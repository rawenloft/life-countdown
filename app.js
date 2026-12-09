import {
  MS_PER_DAY,
  CLOUD_CHUNK_BYTES,
  parseISODate,
  toISODate,
  diffDays,
  getEndDate,
  countSeasonalMilestones,
  getCelebrationStats,
  calendarDiff,
  parseSharedParamString,
  encodeShareParam,
  utf8ByteLength,
  splitUtf8Chunks,
} from './src/core.js';
import { encryptPrivatePayload, decryptPrivatePayload } from './src/crypto.js';
import { I18N } from './src/i18n.js';

(() => {
  const tg = window.Telegram?.WebApp;
  const isTelegramEnv = Boolean(tg && tg.initData);

  const DEFAULT_SETTINGS = {
    birthDate: '1985-08-07',
    targetAge: 90,
    endRule: 'birthday', // 'birthday' | 'year_end'
    lang: 'uk', // 'uk' | 'en'
  };

  const STORAGE_KEY = 'memento_life_tma_v2';
  const GOALS_KEY = 'memento_life_goals_v1';
  const CELEBRATIONS_KEY = 'memento_life_celebrations_v1';
  const CIRCLE_KEY = 'memento_life_circle_v1';
  const HOLIDAYUA_CACHE_KEY = 'memento_today_digest_v2';
  const HOLIDAYUA_API =
    'https://holidayua.com.ua/wp-json/wp/v2/posts?categories=4,6,8,11&per_page=8&_fields=id,date,link,title,excerpt,categories';
  const CHRISTIAN_RE = /церков|християн|свят(ий|ого|ої|их)|апостол|мученик|різдв|великд|пост|іменин|свято|saint|feast|christian|orthodox|catholic/i;

  // Set your @BotFather /newapp slug here (e.g. 'my_life_countdown_bot/countdown') for native Telegram deep links
  const TELEGRAM_APP_PATH = 'my_life_count_bot/live_life';

  const haptic = {
    tap: () => tg?.HapticFeedback?.impactOccurred?.('light'),
    select: () => tg?.HapticFeedback?.selectionChanged?.(),
    success: () => tg?.HapticFeedback?.notificationOccurred?.('success'),
  };

  let ownSettings = { ...DEFAULT_SETTINGS };
  let settings = { ...DEFAULT_SETTINGS };
  let goals = []; // [{ id, title, date }]
  let celebrations = []; // [{ id, title, date }]
  let circle = []; // [{ id, name, birthDate, targetAge, endRule }]
  let activeProfileName = null;
  let hasConfigured = false;
  let isViewingShared = false;
  let isOnboarding = false;
  let countdownMode = 'remaining';
  let goalFilterMode = 'top3'; // 'top3' | '3m'
  let viewYear = new Date().getFullYear();
  let viewMonth = new Date().getMonth();
  let selectedDateStr = toISODate(new Date());
  let selectedYearIndex = null;
  let selectedWeekIndex = null;
  let lastCardBlob = null;
  let lastFocusedEl = null;
  let birthDatePicker = null;
  let goalDatePicker = null;
  let dailyDigest = null; // { christian: [], births: [], world: [], articles: [] }
  let activeDailyTab = 'christian';
  let lastHolidayFetchKey = '';

  const $ = (id) => document.getElementById(id);
  const t = () => I18N[ownSettings.lang] || I18N.uk;

  function formatDate(d) {
    const dict = t();
    if (ownSettings.lang === 'uk') {
      return `${d.getDate()} ${dict.monthsShort[d.getMonth()]} ${d.getFullYear()}`;
    }
    return `${dict.monthsShort[d.getMonth()]} ${d.getDate()}, ${d.getFullYear()}`;
  }

  function formatNum(n) {
    return n.toLocaleString(ownSettings.lang === 'uk' ? 'uk-UA' : 'en-US');
  }

  function parseSharedParams() {
    const raw =
      tg?.initDataUnsafe?.start_param ||
      new URLSearchParams(window.location.search).get('startapp') ||
      '';
    return parseSharedParamString(raw);
  }

  function buildShareUrl(cfg) {
    const param = encodeShareParam(cfg);
    return TELEGRAM_APP_PATH
      ? `https://t.me/${TELEGRAM_APP_PATH}?startapp=${param}`
      : `${window.location.origin}${window.location.pathname}?startapp=${param}`;
  }

  function cloudGetItemSafe(key, fallbackVal, cb) {
    let settled = false;
    const done = (val) => {
      if (settled) return;
      settled = true;
      cb(val);
    };
    const timer = setTimeout(() => done(fallbackVal), 450);
    try {
      tg.CloudStorage.getItem(key, (err, val) => {
        clearTimeout(timer);
        done(!err && val ? val : fallbackVal);
      });
    } catch (_) {
      clearTimeout(timer);
      done(fallbackVal);
    }
  }

  function storageGet(key, cb) {
    let localVal = null;
    try {
      localVal = localStorage.getItem(key);
    } catch (_) { }

    const canUseCloud = isTelegramEnv && tg.isVersionAtLeast?.('6.9') && tg.CloudStorage?.getItem;
    if (!canUseCloud) {
      cb(localVal);
      return;
    }

    cloudGetItemSafe(key, localVal, (raw) => {
      if (!raw) {
        cb(localVal);
        return;
      }
      if (raw.startsWith('{"__chunks":')) {
        try {
          const meta = JSON.parse(raw);
          const count = Number(meta.__chunks);
          if (Number.isInteger(count) && count > 0) {
            const chunkKeys = Array.from({ length: count }, (_, i) => `${key}__c${i}`);
            if (tg.CloudStorage.getItems) {
              let settled = false;
              const done = (val) => {
                if (settled) return;
                settled = true;
                cb(val);
              };
              const timer = setTimeout(() => done(localVal), 600);
              try {
                tg.CloudStorage.getItems(chunkKeys, (err, map) => {
                  clearTimeout(timer);
                  if (err || !map) {
                    done(localVal);
                    return;
                  }
                  const parts = chunkKeys.map((k) => map[k]);
                  if (parts.some((p) => typeof p !== 'string' || !p.length)) {
                    done(localVal);
                    return;
                  }
                  done(parts.join(''));
                });
                return;
              } catch (_) {
                clearTimeout(timer);
              }
            }

            let remaining = count;
            const parts = new Array(count);
            let failed = false;
            chunkKeys.forEach((ck, idx) => {
              cloudGetItemSafe(ck, null, (part) => {
                if (typeof part !== 'string' || !part.length) failed = true;
                parts[idx] = part;
                remaining -= 1;
                if (remaining === 0) {
                  cb(failed ? localVal : parts.join(''));
                }
              });
            });
            return;
          }
        } catch (_) { }
      }
      cb(raw);
    });
  }

  function storageSet(key, val) {
    try {
      localStorage.setItem(key, val);
    } catch (_) { }

    const canUseCloud = isTelegramEnv && tg.isVersionAtLeast?.('6.9') && tg.CloudStorage?.setItem;
    if (!canUseCloud) return;

    try {
      if (utf8ByteLength(val) <= CLOUD_CHUNK_BYTES) {
        tg.CloudStorage.setItem(key, val);
        if (tg.CloudStorage.removeItems) {
          const staleKeys = Array.from({ length: 16 }, (_, i) => `${key}__c${i}`);
          tg.CloudStorage.removeItems(staleKeys);
        }
      } else {
        const chunks = splitUtf8Chunks(val, CLOUD_CHUNK_BYTES);
        chunks.forEach((chunk, i) => {
          tg.CloudStorage.setItem(`${key}__c${i}`, chunk);
        });
        tg.CloudStorage.setItem(key, JSON.stringify({ __chunks: chunks.length }));
      }
    } catch (_) { }
  }

  function loadAllData(cb) {
    storageGet(STORAGE_KEY, (settingsRaw) => {
      if (settingsRaw) {
        try {
          ownSettings = { ...DEFAULT_SETTINGS, ...JSON.parse(settingsRaw) };
          hasConfigured = true;
        } catch (_) { }
      }

      storageGet(GOALS_KEY, (goalsRaw) => {
        if (goalsRaw) {
          try {
            const parsed = JSON.parse(goalsRaw);
            if (Array.isArray(parsed)) goals = parsed;
          } catch (_) { }
        }

        storageGet(CELEBRATIONS_KEY, (celebRaw) => {
          if (celebRaw) {
            try {
              const parsed = JSON.parse(celebRaw);
              if (Array.isArray(parsed)) celebrations = parsed;
            } catch (_) { }
          }

          storageGet(CIRCLE_KEY, (circleRaw) => {
            if (circleRaw) {
              try {
                const parsed = JSON.parse(circleRaw);
                if (Array.isArray(parsed)) circle = parsed;
              } catch (_) { }
            }

            const shared = parseSharedParams();
            if (shared) {
              isViewingShared = true;
              activeProfileName = null;
              settings = { ...shared, lang: ownSettings.lang };
            } else {
              isViewingShared = false;
              activeProfileName = null;
              settings = { ...ownSettings };
            }
            cb();
          });
        });
      });
    });
  }

  function saveSettings(newSettings) {
    ownSettings = { ...ownSettings, ...newSettings };
    hasConfigured = true;
    isViewingShared = false;
    activeProfileName = null;
    settings = { ...ownSettings };
    storageSet(STORAGE_KEY, JSON.stringify(ownSettings));
    try {
      const url = new URL(window.location.href);
      if (url.searchParams.has('startapp')) {
        url.searchParams.delete('startapp');
        window.history.replaceState({}, '', url.pathname + url.search + url.hash);
      }
    } catch (_) { }
  }

  function saveGoals() {
    storageSet(GOALS_KEY, JSON.stringify(goals));
  }

  function saveCelebrations() {
    storageSet(CELEBRATIONS_KEY, JSON.stringify(celebrations));
  }

  function saveCircle() {
    storageSet(CIRCLE_KEY, JSON.stringify(circle));
  }

  function applyStaticTranslations() {
    const dict = t();
    document.documentElement.lang = ownSettings.lang;
    $('appTitle').textContent = dict.appTitle;
    $('langToggleBtn').textContent = dict.langSwitchBtn;
    $('exitSharedBtn').textContent = hasConfigured ? dict.useMine : dict.createMine;

    const unitIds = ['labelYears', 'labelMonths', 'labelDays', 'labelHours', 'labelMins', 'labelSecs'];
    unitIds.forEach((id, i) => {
      $(id).textContent = dict.units[i];
    });

    $('exportCardBtn').textContent = dict.exportCardBtn;
    $('browserShareBtn').textContent = dict.browserShareBtn;

    $('tabCalendar').textContent = dict.tabs.calendar;
    $('tabYears').textContent = dict.tabs.years;
    $('tabWeeks').textContent = dict.tabs.weeks;
    $('tabMilestones').textContent = dict.tabs.milestones;

    $('jumpBirth').textContent = dict.jumps.birth;
    $('jumpToday').textContent = dict.jumps.today;
    $('jumpEnd').textContent = dict.jumps.end;

    $('addGoalFromCalBtn').textContent = dict.addGoalShort;
    $('addCelebFromCalBtn').textContent = dict.addCelebShort;
    $('addGoalFromMainBtn').textContent = dict.addGoalShort;
    $('addGoalFromTabBtn').textContent = dict.addGoalTab;
    $('addCelebFromTabBtn').textContent = dict.addCelebTab;
    $('mainGoalsTitle').textContent = dict.mainGoalsTitle;
    $('goalFilterBtn').textContent = goalFilterMode === '3m' ? dict.goalFilter3m : dict.goalFilterTop3;
    $('cardModalTitle').textContent = dict.cardModalTitle;
    $('backCardBtn').textContent = dict.backBtn;
    $('downloadCardBtn').textContent = dict.downloadCardBtn;

    const weekdaySpans = $('calWeekdays').querySelectorAll('span');
    dict.weekdays.forEach((wd, i) => {
      if (weekdaySpans[i]) weekdaySpans[i].textContent = wd;
    });

    $('yearsPanelTitle').textContent = dict.yearsPanelTitle;
    document.querySelectorAll('.lbl-lived').forEach((el) => (el.textContent = dict.legendLived));
    document.querySelectorAll('.lbl-now').forEach((el) => (el.textContent = dict.legendNow));
    document.querySelectorAll('.lbl-left').forEach((el) => (el.textContent = dict.legendLeft));
    if (selectedYearIndex === null) {
      $('yearInspectorTitle').textContent = dict.yearTapTitle;
      $('yearInspectorSub').textContent = dict.yearTapSub;
    }

    if (selectedWeekIndex === null) {
      $('weekInspectorTitle').textContent = dict.weekTapTitle;
      $('weekInspectorSub').textContent = dict.weekTapSub;
    }

    $('milestonesPanelTitle').textContent = dict.milestonesTitle;

    $('settingsTitle').textContent = isOnboarding ? dict.onboardingTitle : dict.settingsTitle;
    $('onboardingNote').textContent = dict.onboardingNote;
    $('fieldLangLabel').textContent = dict.fieldLang;
    $('fieldBirthLabel').textContent = dict.fieldBirth;
    $('fieldAgeLabel').textContent = dict.fieldAge;
    $('fieldRuleLabel').textContent = dict.fieldRule;
    $('optRuleBirthday').textContent = dict.optRuleBirthday;
    $('optRuleYearEnd').textContent = dict.optRuleYearEnd;
    $('resetSettingsBtn').textContent = dict.resetBtn;
    $('saveSettingsBtn').textContent = isOnboarding ? dict.startBtn : dict.saveBtn;
    $('backupTitle').textContent = dict.backupTitle;
    $('exportBackupBtn').textContent = dict.exportBackupBtn;
    $('importBackupBtn').textContent = dict.importBackupBtn;
    $('dailyHolidayBadge').textContent = dict.dailyHolidayBadge;
    $('dailyTabChristian').textContent = dict.dailyTabs.christian;
    $('dailyTabBirths').textContent = dict.dailyTabs.births;
    $('dailyTabWorld').textContent = dict.dailyTabs.world;
    $('dailyTabArticles').textContent = dict.dailyTabs.articles;

    $('goalModalTitle').textContent = dict.goalModalTitle;
    $('fieldGoalTypeLabel').textContent = dict.fieldGoalType;
    $('optTypeGoal').textContent = dict.optTypeGoal;
    $('optTypeCeleb').textContent = dict.optTypeCeleb;
    $('fieldGoalTitleLabel').textContent = dict.fieldGoalTitle;
    $('fieldGoalDateLabel').textContent = dict.fieldGoalDate;
    $('cancelGoalBtn').textContent = dict.cancelBtn;
    $('saveGoalBtn').textContent = dict.addBtn;

    $('circleModalTitle').textContent = dict.circleModalTitle;
    $('unlockSubhead').textContent = dict.unlockSubhead;
    $('fieldUnlockCodeLabel').textContent = dict.fieldUnlockCode;
    $('fieldUnlockPinLabel').textContent = dict.fieldUnlockPin;
    $('unlockSubmitBtn').textContent = dict.unlockSubmitBtn;
    $('createCodeSubhead').textContent = dict.createCodeSubhead;
    $('fieldShareNameLabel').textContent = dict.fieldShareName;
    $('fieldCreatePinLabel').textContent = dict.fieldCreatePin;
    $('createCodeBtn').textContent = dict.createCodeBtn;
    $('copyPrivateCodeBtn').textContent = dict.copyBtn;

    if (tg?.MainButton) {
      updateTelegramMainButton();
    }

    birthDatePicker?.refreshLabels();
    goalDatePicker?.refreshLabels();
  }

  function decodeHtmlText(html) {
    if (!html) return '';
    try {
      const doc = new DOMParser().parseFromString(html, 'text/html');
      return (doc.body.textContent || '').replace(/\s+/g, ' ').trim();
    } catch (_) {
      return html.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
    }
  }

  function renderDailyHoliday() {
    const card = $('dailyHolidayCard');
    if (!dailyDigest) {
      card.classList.add('hidden');
      return;
    }

    const dict = t();
    $('dailyHolidayDate').textContent = formatDate(new Date());
    document.querySelectorAll('.daily-tab').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.dailyTab === activeDailyTab);
    });

    const list = $('dailyTabList');
    list.innerHTML = '';
    const items = dailyDigest[activeDailyTab] || [];

    if (!items.length) {
      const empty = document.createElement('div');
      empty.className = 'main-goal-empty';
      empty.textContent = dict.dailyEmptyTab;
      list.appendChild(empty);
      card.classList.remove('hidden');
      return;
    }

    items.slice(0, 4).forEach((item) => {
      const row = document.createElement('div');
      row.className = 'daily-item';

      const textEl = document.createElement('div');
      textEl.className = 'daily-item-text';
      if (item.year) {
        const yearSpan = document.createElement('span');
        yearSpan.className = 'daily-item-year';
        yearSpan.textContent = `${item.year}`;
        textEl.appendChild(yearSpan);
      }
      textEl.appendChild(document.createTextNode(item.title));
      row.appendChild(textEl);

      if (item.link) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'pill-btn daily-item-link';
        btn.textContent = dict.dailyReadBtn;
        btn.addEventListener('click', () => {
          haptic.tap();
          if (isTelegramEnv && tg?.openLink) tg.openLink(item.link);
          else window.open(item.link, '_blank', 'noopener,noreferrer');
        });
        row.appendChild(btn);
      }
      list.appendChild(row);
    });

    card.classList.remove('hidden');
  }

  async function loadDailyHolidays() {
    const now = new Date();
    const todayKey = toISODate(now);
    const lang = ownSettings.lang === 'en' ? 'en' : 'uk';
    const cacheKey = `${todayKey}_${lang}`;
    if (lastHolidayFetchKey === cacheKey && dailyDigest) {
      renderDailyHoliday();
      return;
    }

    let cached = null;
    try {
      const raw = localStorage.getItem(HOLIDAYUA_CACHE_KEY);
      if (raw) cached = JSON.parse(raw);
    } catch (_) {}

    if (cached && cached.key === cacheKey && cached.digest) {
      dailyDigest = cached.digest;
      lastHolidayFetchKey = cacheKey;
      renderDailyHoliday();
      return;
    }

    if (cached && cached.digest) {
      dailyDigest = cached.digest;
      renderDailyHoliday();
    }

    const mm = String(now.getMonth() + 1).padStart(2, '0');
    const dd = String(now.getDate()).padStart(2, '0');
    const wikiUrl = `https://${lang}.wikipedia.org/api/rest_v1/feed/onthisday/all/${mm}/${dd}`;

    try {
      const [huaRes, wikiRes] = await Promise.allSettled([
        fetch(HOLIDAYUA_API, { cache: 'no-store' }),
        fetch(wikiUrl, { cache: 'no-store' }),
      ]);

      const christian = [];
      const births = [];
      const world = [];
      const articles = [];

      if (huaRes.status === 'fulfilled' && huaRes.value.ok) {
        const posts = await huaRes.value.json();
        if (Array.isArray(posts)) {
          posts.forEach((p) => {
            const title = decodeHtmlText(p.title?.rendered || '');
            if (!title) return;
            const entry = { title, link: p.link || 'https://holidayua.com.ua/' };
            articles.push(entry);
            const cats = Array.isArray(p.categories) ? p.categories : [];
            if (cats.includes(6) || cats.includes(11)) christian.push(entry);
            if (cats.includes(4) || cats.includes(8)) world.push(entry);
          });
        }
      }

      if (wikiRes.status === 'fulfilled' && wikiRes.value.ok) {
        const wiki = await wikiRes.value.json();
        if (Array.isArray(wiki?.births)) {
          wiki.births.slice(0, 5).forEach((b) => {
            if (!b?.text) return;
            const pageUrl = b.pages?.[0]?.content_urls?.desktop?.page || '';
            births.push({ year: b.year, title: b.text, link: pageUrl });
          });
        }
        if (Array.isArray(wiki?.holidays)) {
          wiki.holidays.forEach((h) => {
            if (!h?.text) return;
            const pageUrl = h.pages?.[0]?.content_urls?.desktop?.page || '';
            const entry = { title: h.text, link: pageUrl };
            if (CHRISTIAN_RE.test(h.text)) christian.push(entry);
            else world.push(entry);
          });
        }
      }

      const hasAny = christian.length || births.length || world.length || articles.length;
      if (!hasAny) return;

      dailyDigest = { christian, births, world, articles };
      lastHolidayFetchKey = cacheKey;
      try {
        localStorage.setItem(HOLIDAYUA_CACHE_KEY, JSON.stringify({ key: cacheKey, digest: dailyDigest }));
      } catch (_) {}
      renderDailyHoliday();
    } catch (_) {
      // Keep cached items if offline or blocked
    }
  }

  function updateTicker() {
    const todayKey = toISODate(new Date());
    const expectedKey = `${todayKey}_${ownSettings.lang === 'en' ? 'en' : 'uk'}`;
    if (lastHolidayFetchKey && lastHolidayFetchKey !== expectedKey) {
      loadDailyHolidays();
    }
    const dict = t();
    const now = new Date();
    const birth = parseISODate(settings.birthDate);
    const end = getEndDate(settings);

    const totalMs = Math.max(1, end.getTime() - birth.getTime());
    const elapsedMs = Math.max(0, Math.min(totalMs, now.getTime() - birth.getTime()));

    const livedPct = (elapsedMs / totalMs) * 100;
    const remainPct = Math.max(0, 100 - livedPct);

    const isLivedMode = countdownMode === 'lived';
    const breakdown = isLivedMode ? calendarDiff(birth, now) : calendarDiff(now, end);

    $('tickYears').textContent = String(breakdown.years).padStart(2, '0');
    $('tickMonths').textContent = String(breakdown.months).padStart(2, '0');
    $('tickDays').textContent = String(breakdown.days).padStart(2, '0');
    $('tickHours').textContent = String(breakdown.hours).padStart(2, '0');
    $('tickMins').textContent = String(breakdown.minutes).padStart(2, '0');
    $('tickSecs').textContent = String(breakdown.seconds).padStart(2, '0');

    const totalDaysLeft = Math.max(0, diffDays(now, end));
    const totalDaysLived = Math.max(0, diffDays(birth, now));
    const activeDays = isLivedMode ? totalDaysLived : totalDaysLeft;
    const w = Math.floor(activeDays / 7);
    const d = activeDays % 7;

    if (!isLivedMode) {
      $('countdownModeLabel').innerHTML = dict.remainingUntil(formatDate(end));
      $('toggleModeBtn').textContent = dict.modeRemaining;
      $('statDays').textContent = formatNum(totalDaysLeft);
      $('statDaysLabel').textContent = dict.daysLeft;
      $('statWeeks').textContent = dict.weekShort(formatNum(w), d);
      $('statWeeksLabel').textContent = dict.weeksLeft;
      $('statPercent').textContent = `${remainPct.toFixed(2)}%`;
      $('statPercentLabel').textContent = dict.remainingLabel;
    } else {
      $('countdownModeLabel').innerHTML = dict.livedSince(formatDate(birth));
      $('toggleModeBtn').textContent = dict.modeLived;
      $('statDays').textContent = formatNum(totalDaysLived);
      $('statDaysLabel').textContent = dict.daysLived;
      $('statWeeks').textContent = dict.weekShort(formatNum(w), d);
      $('statWeeksLabel').textContent = dict.weeksLived;
      $('statPercent').textContent = `${livedPct.toFixed(2)}%`;
      $('statPercentLabel').textContent = dict.livedLabel;
    }

    const seasonal = isLivedMode
      ? countSeasonalMilestones(birth, now)
      : countSeasonalMilestones(now, end);
    $('relSummers').textContent = dict.relSummers(formatNum(seasonal.summers), isLivedMode);
    $('relWeekends').textContent = dict.relWeekends(formatNum(w), isLivedMode);
    $('relNewYears').textContent = dict.relNewYears(formatNum(seasonal.newYears), isLivedMode);

    $('progressFill').style.width = `${livedPct.toFixed(2)}%`;
    $('birthDateMeta').textContent = dict.bornMeta(formatDate(birth));
    $('livedPctMeta').textContent = dict.livedPctMeta(livedPct.toFixed(1));
  }

  function populateCalendarSelectors() {
    const dict = t();
    const birth = parseISODate(settings.birthDate);
    const end = getEndDate(settings);

    const monthSel = $('calMonthSelect');
    monthSel.innerHTML = dict.monthsFull.map((m, idx) => `<option value="${idx}">${m}</option>`).join('');

    const yearSel = $('calYearSelect');
    const minY = birth.getFullYear();
    const maxY = end.getFullYear();
    let opts = '';
    for (let y = minY; y <= maxY; y++) {
      opts += `<option value="${y}">${y}</option>`;
    }
    yearSel.innerHTML = opts;
  }

  function renderCalendar() {
    const birth = parseISODate(settings.birthDate);
    const end = getEndDate(settings);
    const today = new Date();
    const todayStr = toISODate(today);
    const birthStr = toISODate(birth);
    const endStr = toISODate(end);
    const goalDates = isViewingShared ? new Set() : new Set(goals.map((g) => g.date));
    const celebMonthDays = isViewingShared
      ? new Set()
      : new Set(
        celebrations.map((c) => {
          const dt = parseISODate(c.date);
          return `${dt.getMonth()}-${dt.getDate()}`;
        })
      );

    $('calMonthSelect').value = String(viewMonth);
    $('calYearSelect').value = String(viewYear);

    const firstDay = new Date(viewYear, viewMonth, 1);
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    const startOffset = (firstDay.getDay() + 6) % 7;

    const grid = $('calGrid');
    grid.innerHTML = '';

    for (let i = 0; i < startOffset; i++) {
      const empty = document.createElement('div');
      empty.className = 'cal-cell empty';
      grid.appendChild(empty);
    }

    for (let day = 1; day <= daysInMonth; day++) {
      const cellDate = new Date(viewYear, viewMonth, day);
      const iso = toISODate(cellDate);
      const md = `${cellDate.getMonth()}-${cellDate.getDate()}`;
      const cell = document.createElement('button');
      cell.type = 'button';
      cell.className = 'cal-cell';
      cell.textContent = String(day);

      if (iso < birthStr || iso > endStr) cell.classList.add('outside');
      else if (iso < todayStr) cell.classList.add('past');

      if (iso === todayStr) cell.classList.add('today');
      if (iso === selectedDateStr) cell.classList.add('selected');
      if (cellDate.getMonth() === birth.getMonth() && cellDate.getDate() === birth.getDate()) {
        cell.classList.add('birthday');
      }
      if (iso === endStr) cell.classList.add('endday');
      if (goalDates.has(iso)) cell.classList.add('hasgoal');
      else if (celebMonthDays.has(md)) cell.classList.add('hasceleb');

      cell.addEventListener('click', () => {
        haptic.select();
        selectedDateStr = iso;
        renderCalendar();
        inspectDate(cellDate);
      });

      grid.appendChild(cell);
    }
  }

  function inspectDate(d) {
    const dict = t();
    const birth = parseISODate(settings.birthDate);
    const end = getEndDate(settings);
    const daysFromBirth = diffDays(birth, d);
    const daysToEnd = diffDays(d, end);
    const ageYears = Math.floor(daysFromBirth / 365.2425);

    $('inspectorTitle').textContent = formatDate(d);
    if (daysFromBirth < 0) {
      $('inspectorSub').textContent = dict.beforeBirth(formatNum(Math.abs(daysFromBirth)));
    } else if (daysToEnd < 0) {
      $('inspectorSub').textContent = dict.afterEnd(formatNum(Math.abs(daysToEnd)));
    } else {
      const wLeft = Math.floor(daysToEnd / 7);
      const dRem = daysToEnd % 7;
      $('inspectorSub').textContent = dict.dayInspector(
        formatNum(daysFromBirth),
        ageYears,
        formatNum(daysToEnd),
        formatNum(wLeft),
        dRem
      );
    }

    const iso = toISODate(d);
    const list = $('dayGoalsList');
    list.innerHTML = '';

    $('addGoalFromCalBtn').classList.toggle('hidden', isViewingShared);
    $('addCelebFromCalBtn').classList.toggle('hidden', isViewingShared);
    if (isViewingShared) return;

    goals
      .filter((g) => g.date === iso)
      .forEach((g) => {
        const row = document.createElement('div');
        row.className = 'day-goal-pill';
        const titleSpan = document.createElement('span');
        titleSpan.textContent = `🎯 ${g.title}`;
        const delBtn = document.createElement('button');
        delBtn.type = 'button';
        delBtn.className = 'goal-del-btn';
        delBtn.textContent = '✕';
        delBtn.addEventListener('click', () => deleteGoal(g.id));
        row.appendChild(titleSpan);
        row.appendChild(delBtn);
        list.appendChild(row);
      });

    celebrations
      .filter((c) => {
        const cd = parseISODate(c.date);
        return cd.getMonth() === d.getMonth() && cd.getDate() === d.getDate();
      })
      .forEach((c) => {
        const stats = getCelebrationStats(c.date, new Date(), end);
        const row = document.createElement('div');
        row.className = 'day-goal-pill celeb';
        const titleSpan = document.createElement('span');
        titleSpan.textContent = `🎉 ${c.title} (${dict.celebSummary(formatNum(stats.remainingCount), stats.annivNum)})`;
        const delBtn = document.createElement('button');
        delBtn.type = 'button';
        delBtn.className = 'goal-del-btn';
        delBtn.textContent = '✕';
        delBtn.addEventListener('click', () => deleteCelebration(c.id));
        row.appendChild(titleSpan);
        row.appendChild(delBtn);
        list.appendChild(row);
      });
  }

  function deleteGoal(id) {
    haptic.tap();
    goals = goals.filter((g) => g.id !== id);
    saveGoals();
    refreshAll();
  }

  function deleteCelebration(id) {
    haptic.tap();
    celebrations = celebrations.filter((c) => c.id !== id);
    saveCelebrations();
    refreshAll();
  }

  function renderMainGoals() {
    const section = $('mainGoalsSection');
    section.classList.toggle('hidden', isViewingShared);
    const list = $('mainGoalsList');
    list.innerHTML = '';
    if (isViewingShared) return;

    const dict = t();

    const now = new Date();
    const upcoming = goals
      .map((g) => ({ ...g, delta: diffDays(now, parseISODate(g.date)) }))
      .filter((g) => g.delta >= 0)
      .sort((a, b) => a.delta - b.delta);

    const filtered = goalFilterMode === '3m' ? upcoming.filter((g) => g.delta <= 92) : upcoming;
    const itemsToShow = filtered.slice(0, 3);

    if (!itemsToShow.length) {
      const empty = document.createElement('div');
      empty.className = 'main-goal-empty';
      empty.textContent = goalFilterMode === '3m' ? dict.mainGoalsEmpty3m : dict.mainGoalsEmpty;
      list.appendChild(empty);
      return;
    }

    itemsToShow.forEach((g) => {
      const row = document.createElement('div');
      row.className = 'day-goal-pill';
      const left = document.createElement('span');
      left.textContent = `🎯 ${g.title} • ${dict.inDays(formatNum(g.delta))}`;
      const delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.className = 'goal-del-btn';
      delBtn.textContent = '✕';
      delBtn.addEventListener('click', () => deleteGoal(g.id));
      row.appendChild(left);
      row.appendChild(delBtn);
      list.appendChild(row);
    });
  }

  function renderYearsGrid() {
    const birth = parseISODate(settings.birthDate);
    const now = new Date();
    const totalYears = Number(settings.targetAge) + (settings.endRule === 'year_end' ? 1 : 0);

    let currentAge = now.getFullYear() - birth.getFullYear();
    const hadBirthdayThisYear =
      now.getMonth() > birth.getMonth() ||
      (now.getMonth() === birth.getMonth() && now.getDate() >= birth.getDate());
    if (!hadBirthdayThisYear) currentAge -= 1;

    const grid = $('yearsGrid');
    grid.innerHTML = '';

    for (let y = 0; y < totalYears; y++) {
      const box = document.createElement('button');
      box.type = 'button';
      box.className = 'year-box';
      box.textContent = String(y);

      if (y < currentAge) box.classList.add('lived');
      else if (y === currentAge) box.classList.add('current');
      else box.classList.add('future');

      if (selectedYearIndex === y) box.classList.add('selected');

      box.addEventListener('click', () => {
        haptic.select();
        selectedYearIndex = y;
        renderYearsGrid();
        inspectYear(y, birth, now);
      });

      grid.appendChild(box);
    }

    if (selectedYearIndex !== null) {
      inspectYear(selectedYearIndex, birth, now);
    }
  }

  function inspectYear(age, birth, now) {
    const dict = t();
    const yStart = new Date(birth.getFullYear() + age, birth.getMonth(), birth.getDate());
    const yEnd = new Date(birth.getFullYear() + age + 1, birth.getMonth(), birth.getDate());
    const statusKey = now >= yEnd ? 'lived' : now >= yStart ? 'current' : 'future';
    const daysToStart = diffDays(now, yStart);

    $('yearInspectorTitle').textContent = dict.yearTitle(
      age,
      yStart.getFullYear(),
      yEnd.getFullYear(),
      dict.yearStatus[statusKey]
    );

    if (statusKey === 'future') {
      $('yearInspectorSub').textContent = dict.yearSubFuture(formatDate(yStart), formatDate(yEnd), formatNum(daysToStart));
    } else if (statusKey === 'current') {
      const leftInYear = diffDays(now, yEnd);
      $('yearInspectorSub').textContent = dict.yearSubCurrent(formatDate(yStart), formatDate(yEnd), formatNum(leftInYear));
    } else {
      $('yearInspectorSub').textContent = dict.yearSubLived(formatDate(yStart), formatDate(yEnd));
    }
  }

  let weeksLayout = null;

  function renderWeeksCanvas() {
    const dict = t();
    const canvas = $('weeksCanvas');
    const wrap = canvas.parentElement;
    const birth = parseISODate(settings.birthDate);
    const now = new Date();
    const totalYears = Number(settings.targetAge) + (settings.endRule === 'year_end' ? 1 : 0);
    const cols = 52;
    const rows = totalYears;

    const livedWeeks = Math.max(0, Math.floor(diffDays(birth, now) / 7));

    const width = Math.max(260, wrap.clientWidth - 20);
    const cell = Math.max(4, Math.floor(width / cols));
    const gap = cell >= 6 ? 1.5 : 1;
    const dotSize = Math.max(2.5, cell - gap);
    const height = rows * cell;

    const dpr = window.devicePixelRatio || 1;
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;

    const ctx = canvas.getContext('2d');
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, width, height);

    const styles = getComputedStyle(document.documentElement);
    const colorLived = styles.getPropertyValue('--lived').trim() || '#3b4254';
    const colorFuture = styles.getPropertyValue('--future').trim() || '#4f8cff';
    const colorNow = styles.getPropertyValue('--now').trim() || '#ff5c7c';
    const colorGold = styles.getPropertyValue('--gold').trim() || '#f5b942';

    const offsetX = Math.floor((width - cols * cell) / 2);

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const idx = r * cols + c;
        const x = offsetX + c * cell;
        const y = r * cell;

        if (idx < livedWeeks) ctx.fillStyle = colorLived;
        else if (idx === livedWeeks) ctx.fillStyle = colorNow;
        else ctx.fillStyle = colorFuture;

        ctx.fillRect(x, y, dotSize, dotSize);

        if (selectedWeekIndex === idx) {
          ctx.strokeStyle = colorGold;
          ctx.lineWidth = 1.5;
          ctx.strokeRect(x - 0.5, y - 0.5, dotSize + 1, dotSize + 1);
        }
      }
    }

    weeksLayout = { cols, rows, cell, offsetX, birth, livedWeeks };
    $('weeksTitle').textContent = dict.weeksTitle(formatNum(rows * cols));
  }

  function handleWeekTap(e) {
    if (!weeksLayout) return;
    const dict = t();
    const canvas = $('weeksCanvas');
    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left - weeksLayout.offsetX;
    const y = e.clientY - rect.top;

    const c = Math.floor(x / weeksLayout.cell);
    const r = Math.floor(y / weeksLayout.cell);
    if (c < 0 || c >= weeksLayout.cols || r < 0 || r >= weeksLayout.rows) return;

    haptic.select();
    const idx = r * weeksLayout.cols + c;
    selectedWeekIndex = idx;
    renderWeeksCanvas();

    const wStart = new Date(weeksLayout.birth.getTime() + idx * 7 * MS_PER_DAY);
    const wEnd = new Date(wStart.getTime() + 6 * MS_PER_DAY);
    const statusKey = idx < weeksLayout.livedWeeks ? 'lived' : idx === weeksLayout.livedWeeks ? 'current' : 'future';
    $('weekInspectorTitle').textContent = dict.weekTitle(r, c + 1, formatNum(idx + 1), dict.weekStatus[statusKey]);
    $('weekInspectorSub').textContent = `${formatDate(wStart)} – ${formatDate(wEnd)}`;
  }

  function renderMilestones() {
    const dict = t();
    const birth = parseISODate(settings.birthDate);
    const end = getEndDate(settings);
    const now = new Date();
    const totalDays = diffDays(birth, end);

    const items = [];

    [10000, 15000, 20000, 25000, 30000].forEach((d) => {
      if (d < totalDays) {
        const dt = new Date(birth.getFullYear(), birth.getMonth(), birth.getDate() + d);
        items.push({ name: dict.milestoneDays(formatNum(d)), date: dt, kind: 'milestone' });
      }
    });

    const halfDate = new Date(birth.getFullYear(), birth.getMonth(), birth.getDate() + Math.floor(totalDays / 2));
    items.push({ name: dict.milestoneHalf, date: halfDate, kind: 'milestone' });

    for (let age = 40; age <= Number(settings.targetAge); age += 10) {
      const dt = new Date(birth.getFullYear() + age, birth.getMonth(), birth.getDate());
      items.push({ name: dict.milestoneBday(age), date: dt, kind: 'milestone' });
    }

    $('addGoalFromTabBtn').classList.toggle('hidden', isViewingShared);
    $('addCelebFromTabBtn').classList.toggle('hidden', isViewingShared);

    if (!isViewingShared) {
      goals.forEach((g) => {
        items.push({ id: g.id, name: `🎯 ${g.title}`, date: parseISODate(g.date), kind: 'goal' });
      });

      celebrations.forEach((c) => {
        const stats = getCelebrationStats(c.date, now, end);
        items.push({
          id: c.id,
          name: `🎉 ${c.title}`,
          sub: dict.celebSummary(formatNum(stats.remainingCount), stats.annivNum),
          date: stats.nextDate,
          kind: 'celeb',
        });
      });
    }

    items.sort((a, b) => a.date - b.date);

    const list = $('milestonesList');
    list.innerHTML = '';

    items.forEach((m) => {
      const delta = diffDays(now, m.date);
      const passed = delta < 0;
      const el = document.createElement('div');
      el.className = `milestone-item ${passed ? 'passed' : ''} ${m.kind}`;

      const left = document.createElement('div');
      const nameEl = document.createElement('div');
      nameEl.className = 'milestone-name';
      nameEl.textContent = m.name;
      const dateEl = document.createElement('div');
      dateEl.className = 'milestone-date';
      dateEl.textContent = m.sub ? `${formatDate(m.date)} • ${m.sub}` : formatDate(m.date);
      left.appendChild(nameEl);
      left.appendChild(dateEl);

      const right = document.createElement('div');
      right.className = 'milestone-right';
      const deltaEl = document.createElement('div');
      deltaEl.className = 'milestone-delta';
      deltaEl.textContent = passed ? dict.daysAgo(formatNum(Math.abs(delta))) : dict.inDays(formatNum(delta));
      right.appendChild(deltaEl);

      if (m.kind === 'goal' || m.kind === 'celeb') {
        const delBtn = document.createElement('button');
        delBtn.type = 'button';
        delBtn.className = 'goal-del-btn';
        delBtn.textContent = '✕';
        delBtn.addEventListener('click', () => (m.kind === 'goal' ? deleteGoal(m.id) : deleteCelebration(m.id)));
        right.appendChild(delBtn);
      }

      el.appendChild(left);
      el.appendChild(right);
      list.appendChild(el);
    });
  }

  function renderCircleList() {
    const dict = t();
    const list = $('circleList');
    list.innerHTML = '';

    // Own profile item
    const selfEl = document.createElement('div');
    selfEl.className = `circle-item ${!isViewingShared ? 'active' : ''}`;
    selfEl.setAttribute('role', 'button');
    selfEl.tabIndex = 0;
    const selfInfo = document.createElement('div');
    const selfName = document.createElement('div');
    selfName.className = 'milestone-name';
    selfName.textContent = dict.circleYou;
    const selfMeta = document.createElement('div');
    selfMeta.className = 'circle-meta';
    selfMeta.textContent = `${formatDate(parseISODate(ownSettings.birthDate))} • ${ownSettings.targetAge}`;
    selfInfo.appendChild(selfName);
    selfInfo.appendChild(selfMeta);
    selfEl.appendChild(selfInfo);
    const selectSelf = () => {
      haptic.select();
      isViewingShared = false;
      activeProfileName = null;
      settings = { ...ownSettings };
      closeCircleModal();
      refreshAll();
    };
    selfEl.addEventListener('click', selectSelf);
    selfEl.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        selectSelf();
      }
    });
    list.appendChild(selfEl);

    if (!circle.length) {
      const empty = document.createElement('div');
      empty.className = 'main-goal-empty';
      empty.textContent = dict.circleEmpty;
      list.appendChild(empty);
      return;
    }

    const now = new Date();
    const ownLeftDays = Math.max(0, diffDays(now, getEndDate(ownSettings)));

    circle.forEach((p) => {
      const el = document.createElement('div');
      el.className = `circle-item ${isViewingShared && activeProfileName === p.name ? 'active' : ''}`;
      el.setAttribute('role', 'button');
      el.tabIndex = 0;

      const left = document.createElement('div');
      const nameEl = document.createElement('div');
      nameEl.className = 'milestone-name';
      nameEl.textContent = `👤 ${p.name}`;
      const metaEl = document.createElement('div');
      metaEl.className = 'circle-meta';
      metaEl.textContent = `${formatDate(parseISODate(p.birthDate))} • ${p.targetAge}`;

      const personLeftDays = Math.max(0, diffDays(now, getEndDate({
        birthDate: p.birthDate,
        targetAge: p.targetAge,
        endRule: p.endRule || 'birthday',
      })));
      const overlapDays = Math.min(ownLeftDays, personLeftDays);
      const overlapYrs = (overlapDays / 365.2425).toFixed(1);
      const overlapWeeks = formatNum(Math.floor(overlapDays / 7));
      const diffYrs = Math.round((ownLeftDays - personLeftDays) / 365.2425);

      const compareEl = document.createElement('div');
      compareEl.className = 'circle-compare';
      compareEl.textContent = dict.circleCompare(overlapYrs, overlapWeeks, diffYrs);

      left.appendChild(nameEl);
      left.appendChild(metaEl);
      left.appendChild(compareEl);

      const delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.className = 'goal-del-btn';
      delBtn.textContent = '✕';
      delBtn.setAttribute('aria-label', p.name);
      delBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        haptic.tap();
        circle = circle.filter((c) => c.id !== p.id);
        saveCircle();
        if (activeProfileName === p.name) {
          isViewingShared = false;
          activeProfileName = null;
          settings = { ...ownSettings };
          refreshAll();
        }
        renderCircleList();
      });

      const selectPerson = () => {
        haptic.select();
        isViewingShared = true;
        activeProfileName = p.name;
        settings = {
          birthDate: p.birthDate,
          targetAge: p.targetAge,
          endRule: p.endRule || 'birthday',
          lang: ownSettings.lang,
        };
        closeCircleModal();
        refreshAll();
      };

      el.appendChild(left);
      el.appendChild(delBtn);
      el.addEventListener('click', selectPerson);
      el.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          selectPerson();
        }
      });
      list.appendChild(el);
    });
  }

  function getTopOpenModal() {
    const ids = ['cardModal', 'goalModal', 'circleModal', 'settingsModal'];
    for (const id of ids) {
      const el = $(id);
      if (el && !el.classList.contains('hidden')) return el;
    }
    return null;
  }

  function getFocusableIn(container) {
    return Array.from(
      container.querySelectorAll('button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), [tabindex]:not([tabindex="-1"])')
    ).filter((el) => el.offsetParent !== null && !el.classList.contains('hidden'));
  }

  function focusModal(modalEl) {
    lastFocusedEl = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const focusables = getFocusableIn(modalEl);
    if (focusables.length) {
      requestAnimationFrame(() => focusables[0].focus());
    }
  }

  function restoreFocusIfNoModal() {
    if (!getTopOpenModal() && lastFocusedEl && typeof lastFocusedEl.focus === 'function') {
      lastFocusedEl.focus();
      lastFocusedEl = null;
    }
  }

  function closeCardModal() {
    $('cardModal').classList.add('hidden');
    if (tg?.MainButton && !isOnboarding) tg.MainButton.show();
    updateTelegramBackButton();
    restoreFocusIfNoModal();
  }

  function exportSummaryCard() {
    haptic.tap();
    const dict = t();
    const now = new Date();
    const birth = parseISODate(settings.birthDate);
    const end = getEndDate(settings);

    const totalMs = Math.max(1, end.getTime() - birth.getTime());
    const elapsedMs = Math.max(0, Math.min(totalMs, now.getTime() - birth.getTime()));
    const livedPct = ((elapsedMs / totalMs) * 100).toFixed(1);

    const daysLeft = Math.max(0, diffDays(now, end));
    const weeksLeft = Math.floor(daysLeft / 7);
    const seasonal = countSeasonalMilestones(now, end);

    const W = 1080;
    const H = 1080;
    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d');

    const bgGrad = ctx.createLinearGradient(0, 0, W, H);
    bgGrad.addColorStop(0, '#0f1117');
    bgGrad.addColorStop(1, '#181c28');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, W, H);

    ctx.fillStyle = '#181b24';
    ctx.strokeStyle = 'rgba(142, 149, 168, 0.25)';
    ctx.lineWidth = 3;
    roundRect(ctx, 72, 72, W - 144, H - 144, 36, true, true);

    ctx.fillStyle = '#4f8cff';
    ctx.font = 'bold 28px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
    ctx.fillText(dict.cardTitle, 132, 165);

    ctx.fillStyle = '#8e95a8';
    ctx.font = '500 28px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
    ctx.fillText(`${formatDate(birth)}  →  ${formatDate(end)}`, 132, 220);

    ctx.fillStyle = '#f4f6fb';
    ctx.font = '800 132px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
    ctx.fillText(formatNum(daysLeft), 132, 405);

    ctx.fillStyle = '#8e95a8';
    ctx.font = '700 28px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
    ctx.fillText(dict.cardDaysLeft, 132, 455);

    ctx.fillStyle = '#4f8cff';
    ctx.font = '800 72px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
    ctx.fillText(formatNum(weeksLeft), 132, 585);

    ctx.fillStyle = '#8e95a8';
    ctx.font = '700 24px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
    ctx.fillText(dict.cardWeeksLeft, 132, 628);

    const barX = 132;
    const barY = 710;
    const barW = W - 264;
    const barH = 26;
    ctx.fillStyle = '#0f1117';
    roundRect(ctx, barX, barY, barW, barH, 13, true, false);

    const fillW = Math.max(26, (barW * Number(livedPct)) / 100);
    const barGrad = ctx.createLinearGradient(barX, barY, barX + fillW, barY);
    barGrad.addColorStop(0, '#4f8cff');
    barGrad.addColorStop(1, '#ff5c7c');
    ctx.fillStyle = barGrad;
    roundRect(ctx, barX, barY, fillW, barH, 13, true, false);

    ctx.fillStyle = '#f4f6fb';
    ctx.font = '700 28px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
    ctx.fillText(dict.cardLived(livedPct), 132, 780);

    ctx.fillStyle = '#8e95a8';
    ctx.font = '600 28px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
    ctx.fillText(
      `${dict.relSummers(formatNum(seasonal.summers), false)}   •   ${dict.relNewYears(formatNum(seasonal.newYears), false)}`,
      132,
      890
    );

    $('cardPreviewImg').src = canvas.toDataURL('image/png');
    canvas.toBlob((blob) => {
      lastCardBlob = blob;
    }, 'image/png');

    if (tg?.MainButton) tg.MainButton.hide();
    $('cardModal').classList.remove('hidden');
    updateTelegramBackButton();
    focusModal($('cardModal'));
  }

  async function downloadOrShareCard() {
    if (!lastCardBlob) return;
    haptic.tap();
    const dict = t();
    const file = new File([lastCardBlob], 'life-countdown.png', { type: 'image/png' });
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      try {
        await navigator.share({ files: [file], title: dict.appTitle });
        return;
      } catch (_) { }
    }
    const url = URL.createObjectURL(lastCardBlob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'life-countdown.png';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
  }

  function roundRect(ctx, x, y, w, h, r, fill, stroke) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
    if (fill) ctx.fill();
    if (stroke) ctx.stroke();
  }

  function getSharePayload() {
    const dict = t();
    const now = new Date();
    const end = getEndDate(settings);
    const daysLeft = Math.max(0, diffDays(now, end));
    const weeksLeft = Math.floor(daysLeft / 7);
    return {
      url: buildShareUrl(settings),
      text: dict.shareText(formatNum(daysLeft), formatNum(weeksLeft), formatDate(end)),
    };
  }

  function updateTelegramMainButton() {
    if (!tg?.MainButton) return;
    if (isViewingShared) {
      tg.MainButton.setText(hasConfigured ? t().useMine : t().createMine);
    } else {
      tg.MainButton.setText(t().mainBtnShare);
    }
  }

  function setupTelegramMainButton() {
    if (!tg?.MainButton) return;
    updateTelegramMainButton();
    tg.MainButton.show();
    tg.MainButton.onClick(() => {
      haptic.tap();
      if (isViewingShared) {
        if (!hasConfigured) {
          openModal(true);
          return;
        }
        isViewingShared = false;
        activeProfileName = null;
        settings = { ...ownSettings };
        refreshAll();
        return;
      }
      const { url, text } = getSharePayload();
      tg.openTelegramLink(`https://t.me/share/url?url=${encodeURIComponent(url)}&text=${encodeURIComponent(text)}`);
    });
  }

  function updateTelegramBackButton() {
    if (!tg?.BackButton) return;
    const hasClosableModal =
      !$('cardModal').classList.contains('hidden') ||
      !$('goalModal').classList.contains('hidden') ||
      !$('circleModal').classList.contains('hidden') ||
      (!$('settingsModal').classList.contains('hidden') && !isOnboarding);
    if (hasClosableModal) tg.BackButton.show();
    else tg.BackButton.hide();
  }

  function setupTelegramBackButton() {
    if (!tg?.BackButton) return;
    tg.BackButton.onClick(() => {
      haptic.tap();
      if (!$('cardModal').classList.contains('hidden')) closeCardModal();
      else if (!$('goalModal').classList.contains('hidden')) closeGoalModal();
      else if (!$('circleModal').classList.contains('hidden')) closeCircleModal();
      else if (!$('settingsModal').classList.contains('hidden') && !isOnboarding) closeModal();
    });
    updateTelegramBackButton();
  }

  function applyTelegramTheme() {
    if (!tg) return;
    const root = document.documentElement;
    const scheme = tg.colorScheme === 'light' ? 'light' : 'dark';
    root.dataset.tgScheme = scheme;

    const p = tg.themeParams || {};
    const map = {
      '--bg': p.bg_color,
      '--bg-sec': p.secondary_bg_color,
      '--text': p.text_color,
      '--hint': p.hint_color,
      '--accent': p.button_color,
      '--accent-text': p.button_text_color,
    };
    Object.entries(map).forEach(([cssVar, val]) => {
      if (val) root.style.setProperty(cssVar, val);
    });

    try {
      if (p.bg_color) {
        tg.setHeaderColor?.(p.bg_color);
        tg.setBackgroundColor?.(p.bg_color);
      }
    } catch (_) {}
  }

  function createDatePicker(config) {
    const dayEl = $(config.dayId);
    const monthEl = $(config.monthId);
    const yearEl = $(config.yearId);
    const errorEl = config.errorId ? $(config.errorId) : null;

    function updatePlaceholderClasses() {
      dayEl.classList.toggle('placeholder', !dayEl.value);
      monthEl.classList.toggle('placeholder', !monthEl.value);
      yearEl.classList.toggle('placeholder', !yearEl.value);
    }

    function clearError() {
      if (errorEl) errorEl.classList.add('hidden');
    }

    function getDaysInMonth(yearVal, monthVal) {
      if (!monthVal) return 31;
      const y = yearVal ? Number(yearVal) : 2024;
      return new Date(y, Number(monthVal), 0).getDate();
    }

    function populateDays(preserveVal) {
      const dict = t();
      const maxDays = getDaysInMonth(yearEl.value, monthEl.value);
      let nextVal = preserveVal !== undefined ? preserveVal : dayEl.value;
      if (nextVal && Number(nextVal) > maxDays) {
        nextVal = String(maxDays);
      }

      let html = `<option value="">${dict.dateDayPlaceholder}</option>`;
      for (let d = 1; d <= maxDays; d++) {
        html += `<option value="${d}">${String(d).padStart(2, '0')}</option>`;
      }
      dayEl.innerHTML = html;
      dayEl.value = nextVal || '';
      dayEl.setAttribute('aria-label', dict.dateDayPlaceholder);
      updatePlaceholderClasses();
    }

    function populateMonths(preserveVal) {
      const dict = t();
      const nextVal = preserveVal !== undefined ? preserveVal : monthEl.value;
      let html = `<option value="">${dict.dateMonthPlaceholder}</option>`;
      dict.monthsFull.forEach((name, idx) => {
        html += `<option value="${idx + 1}">${name}</option>`;
      });
      monthEl.innerHTML = html;
      monthEl.value = nextVal || '';
      monthEl.setAttribute('aria-label', dict.dateMonthPlaceholder);
      updatePlaceholderClasses();
    }

    function populateYears(preserveVal) {
      const dict = t();
      const nextVal = preserveVal !== undefined ? preserveVal : yearEl.value;
      const nowYear = new Date().getFullYear();
      const numericPreserve = nextVal ? Number(nextVal) : null;
      const baseMin = typeof config.minYear === 'function' ? config.minYear(nowYear) : config.minYear;
      const baseMax = typeof config.maxYear === 'function' ? config.maxYear(nowYear) : config.maxYear;
      const minYear = numericPreserve ? Math.min(baseMin, numericPreserve) : baseMin;
      const maxYear = numericPreserve ? Math.max(baseMax, numericPreserve) : baseMax;

      let html = `<option value="">${dict.dateYearPlaceholder}</option>`;
      if (config.descending) {
        for (let y = maxYear; y >= minYear; y--) {
          html += `<option value="${y}">${y}</option>`;
        }
      } else {
        for (let y = minYear; y <= maxYear; y++) {
          html += `<option value="${y}">${y}</option>`;
        }
      }
      yearEl.innerHTML = html;
      yearEl.value = nextVal || '';
      yearEl.setAttribute('aria-label', dict.dateYearPlaceholder);
      updatePlaceholderClasses();
    }

    dayEl.addEventListener('change', () => {
      haptic.select();
      clearError();
      updatePlaceholderClasses();
    });

    monthEl.addEventListener('change', () => {
      haptic.select();
      clearError();
      populateDays();
    });

    yearEl.addEventListener('change', () => {
      haptic.select();
      clearError();
      populateDays();
    });

    const picker = {
      refreshLabels() {
        const d = dayEl.value;
        const m = monthEl.value;
        const y = yearEl.value;
        populateYears(y);
        populateMonths(m);
        populateDays(d);
      },
      setValue(isoStr) {
        clearError();
        if (isoStr && /^\d{4}-\d{2}-\d{2}$/.test(isoStr)) {
          const [y, m, d] = isoStr.split('-').map(Number);
          populateYears(String(y));
          populateMonths(String(m));
          populateDays(String(d));
        } else {
          populateYears('');
          populateMonths('');
          populateDays('');
        }
      },
      getValue() {
        const y = yearEl.value;
        const m = monthEl.value;
        const d = dayEl.value;
        if (!y || !m || !d) return '';
        return `${y}-${String(Number(m)).padStart(2, '0')}-${String(Number(d)).padStart(2, '0')}`;
      },
      focusFirstEmpty() {
        if (!dayEl.value) dayEl.focus();
        else if (!monthEl.value) monthEl.focus();
        else if (!yearEl.value) yearEl.focus();
      },
      showError(msg) {
        if (!errorEl) return;
        errorEl.textContent = msg;
        errorEl.classList.remove('hidden');
      },
      clearError,
    };

    picker.setValue('');
    return picker;
  }

  function openModal(mandatory = false) {
    isOnboarding = mandatory;
    haptic.tap();
    if (tg?.MainButton) tg.MainButton.hide();
    $('inputLang').value = ownSettings.lang;
    birthDatePicker.setValue(mandatory ? '' : ownSettings.birthDate);
    $('inputTargetAge').value = mandatory ? '' : ownSettings.targetAge;
    $('inputEndRule').value = ownSettings.endRule;

    $('closeSettingsBtn').classList.toggle('hidden', mandatory);
    $('resetSettingsBtn').classList.toggle('hidden', mandatory);
    $('onboardingNote').classList.toggle('hidden', !mandatory);
    $('backupSection').classList.toggle('hidden', mandatory);
    $('backupStatus').classList.add('hidden');
    applyStaticTranslations();
    $('settingsModal').classList.remove('hidden');
    updateTelegramBackButton();
    focusModal($('settingsModal'));
  }

  function closeModal() {
    if (isOnboarding) return;
    $('settingsModal').classList.add('hidden');
    if (tg?.MainButton) tg.MainButton.show();
    updateTelegramBackButton();
    restoreFocusIfNoModal();
  }

  function openGoalModal(defaultDateStr, type = 'goal') {
    haptic.tap();
    $('inputGoalType').value = type;
    $('inputGoalTitle').value = '';
    $('inputGoalTitle').placeholder = type === 'celebration' ? t().celebPlaceholder : t().goalPlaceholder;
    goalDatePicker.setValue(defaultDateStr || toISODate(new Date()));
    $('goalModal').classList.remove('hidden');
    updateTelegramBackButton();
    focusModal($('goalModal'));
  }

  function closeGoalModal() {
    $('goalModal').classList.add('hidden');
    updateTelegramBackButton();
    restoreFocusIfNoModal();
  }

  function openCircleModal() {
    haptic.tap();
    if (tg?.MainButton) tg.MainButton.hide();
    $('unlockError').classList.add('hidden');
    $('generatedCodeBox').classList.add('hidden');
    renderCircleList();
    $('circleModal').classList.remove('hidden');
    updateTelegramBackButton();
    focusModal($('circleModal'));
  }

  function closeCircleModal() {
    $('circleModal').classList.add('hidden');
    if (tg?.MainButton && !isOnboarding) tg.MainButton.show();
    updateTelegramBackButton();
    restoreFocusIfNoModal();
  }

  function bindEvents() {
    birthDatePicker = createDatePicker({
      dayId: 'birthDay',
      monthId: 'birthMonth',
      yearId: 'birthYear',
      errorId: 'birthDateError',
      minYear: 1900,
      maxYear: (nowYear) => nowYear,
      descending: true,
    });

    goalDatePicker = createDatePicker({
      dayId: 'goalDay',
      monthId: 'goalMonth',
      yearId: 'goalYear',
      errorId: 'goalDateError',
      minYear: 1900,
      maxYear: (nowYear) => nowYear + 120,
      descending: false,
    });

    $('langToggleBtn').addEventListener('click', () => {
      haptic.tap();
      const nextLang = ownSettings.lang === 'uk' ? 'en' : 'uk';
      ownSettings.lang = nextLang;
      settings.lang = nextLang;
      if (hasConfigured) storageSet(STORAGE_KEY, JSON.stringify(ownSettings));
      refreshAll();
    });

    $('inputLang').addEventListener('change', (e) => {
      ownSettings.lang = e.target.value === 'en' ? 'en' : 'uk';
      settings.lang = ownSettings.lang;
      refreshAll();
    });

    $('toggleModeBtn').addEventListener('click', () => {
      haptic.tap();
      countdownMode = countdownMode === 'remaining' ? 'lived' : 'remaining';
      updateTicker();
    });

    document.querySelectorAll('.daily-tab').forEach((btn) => {
      btn.addEventListener('click', () => {
        haptic.select();
        activeDailyTab = btn.dataset.dailyTab || 'christian';
        renderDailyHoliday();
      });
    });

    $('goalFilterBtn').addEventListener('click', () => {
      haptic.select();
      goalFilterMode = goalFilterMode === 'top3' ? '3m' : 'top3';
      applyStaticTranslations();
      renderMainGoals();
    });

    $('exportCardBtn').addEventListener('click', exportSummaryCard);
    $('closeCardBtn').addEventListener('click', closeCardModal);
    $('backCardBtn').addEventListener('click', closeCardModal);
    $('cardBackdrop').addEventListener('click', closeCardModal);
    $('downloadCardBtn').addEventListener('click', downloadOrShareCard);

    if (!isTelegramEnv) {
      $('browserShareBtn').classList.remove('hidden');
      $('browserShareBtn').addEventListener('click', async () => {
        const { url, text } = getSharePayload();
        if (navigator.share) {
          try {
            await navigator.share({ title: t().appTitle, text, url });
            return;
          } catch (_) { }
        }
        try {
          await navigator.clipboard.writeText(`${text} ${url}`);
          $('browserShareBtn').textContent = t().copiedLink;
          setTimeout(() => {
            $('browserShareBtn').textContent = t().browserShareBtn;
          }, 2000);
        } catch (_) { }
      });
    }

    document.querySelectorAll('.tab').forEach((tab) => {
      tab.addEventListener('click', () => {
        haptic.select();
        const target = tab.dataset.tab;
        document.querySelectorAll('.tab').forEach((tEl) => {
          tEl.classList.toggle('active', tEl === tab);
          tEl.setAttribute('aria-selected', tEl === tab ? 'true' : 'false');
        });
        document.querySelectorAll('.panel').forEach((p) => {
          p.classList.toggle('active', p.id === `panel-${target}`);
        });
        if (target === 'weeks') renderWeeksCanvas();
      });
    });

    $('prevMonthBtn').addEventListener('click', () => {
      haptic.select();
      viewMonth -= 1;
      if (viewMonth < 0) {
        viewMonth = 11;
        viewYear -= 1;
      }
      renderCalendar();
    });

    $('nextMonthBtn').addEventListener('click', () => {
      haptic.select();
      viewMonth += 1;
      if (viewMonth > 11) {
        viewMonth = 0;
        viewYear += 1;
      }
      renderCalendar();
    });

    $('calMonthSelect').addEventListener('change', (e) => {
      viewMonth = Number(e.target.value);
      renderCalendar();
    });

    $('calYearSelect').addEventListener('change', (e) => {
      viewYear = Number(e.target.value);
      renderCalendar();
    });

    document.querySelectorAll('[data-jump]').forEach((btn) => {
      btn.addEventListener('click', () => {
        haptic.tap();
        const kind = btn.dataset.jump;
        let targetDate = new Date();
        if (kind === 'birth') targetDate = parseISODate(settings.birthDate);
        else if (kind === 'end') targetDate = getEndDate(settings);

        viewYear = targetDate.getFullYear();
        viewMonth = targetDate.getMonth();
        selectedDateStr = toISODate(targetDate);

        document.querySelectorAll('[data-jump]').forEach((b) => b.classList.toggle('active', b === btn));
        renderCalendar();
        inspectDate(targetDate);
      });
    });

    $('weeksCanvas').addEventListener('click', handleWeekTap);
    window.addEventListener('resize', () => {
      if ($('panel-weeks').classList.contains('active')) renderWeeksCanvas();
    });

    $('exitSharedBtn').addEventListener('click', () => {
      haptic.tap();
      if (!hasConfigured) {
        openModal(true);
        return;
      }
      isViewingShared = false;
      activeProfileName = null;
      settings = { ...ownSettings };
      refreshAll();
    });

    $('openSettingsBtn').addEventListener('click', () => openModal(isViewingShared && !hasConfigured));
    $('closeSettingsBtn').addEventListener('click', closeModal);
    $('settingsBackdrop').addEventListener('click', closeModal);

    $('resetSettingsBtn').addEventListener('click', () => {
      haptic.tap();
      saveSettings(DEFAULT_SETTINGS);
      isOnboarding = false;
      closeModal();
      refreshAll();
    });

    $('exportBackupBtn').addEventListener('click', () => {
      haptic.tap();
      const payload = {
        version: 1,
        exportedAt: new Date().toISOString(),
        settings: ownSettings,
        goals,
        celebrations,
        circle,
      };
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `life-countdown-backup-${toISODate(new Date())}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1500);
    });

    $('importBackupBtn').addEventListener('click', () => {
      haptic.tap();
      $('importBackupInput').value = '';
      $('importBackupInput').click();
    });

    $('importBackupInput').addEventListener('change', async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      const statusEl = $('backupStatus');
      statusEl.classList.remove('hidden', 'error');
      try {
        const text = await file.text();
        const data = JSON.parse(text);
        if (!data || typeof data !== 'object' || !data.settings?.birthDate) {
          throw new Error('Invalid backup');
        }
        if (Array.isArray(data.goals)) {
          goals = data.goals;
          saveGoals();
        }
        if (Array.isArray(data.celebrations)) {
          celebrations = data.celebrations;
          saveCelebrations();
        }
        if (Array.isArray(data.circle)) {
          circle = data.circle;
          saveCircle();
        }
        saveSettings({
          lang: data.settings.lang === 'en' ? 'en' : 'uk',
          birthDate: data.settings.birthDate,
          targetAge: Math.max(1, Math.min(150, Number(data.settings.targetAge) || 90)),
          endRule: data.settings.endRule === 'year_end' ? 'year_end' : 'birthday',
        });
        haptic.success();
        birthDatePicker.setValue(ownSettings.birthDate);
        $('inputLang').value = ownSettings.lang;
        $('inputTargetAge').value = ownSettings.targetAge;
        $('inputEndRule').value = ownSettings.endRule;
        statusEl.textContent = t().backupImported;
        refreshAll();
      } catch (_) {
        statusEl.textContent = t().backupImportErr;
        statusEl.classList.add('error');
      }
    });

    $('settingsForm').addEventListener('submit', (e) => {
      e.preventDefault();
      const birthVal = birthDatePicker.getValue();
      const ageVal = Number($('inputTargetAge').value);
      if (!birthVal) {
        birthDatePicker.showError(t().dateErrIncomplete);
        birthDatePicker.focusFirstEmpty();
        return;
      }
      if (birthVal > toISODate(new Date())) {
        birthDatePicker.showError(t().dateErrFutureBirth);
        return;
      }
      if (!ageVal) return;

      haptic.success();
      saveSettings({
        lang: $('inputLang').value === 'en' ? 'en' : 'uk',
        birthDate: birthVal,
        targetAge: Math.max(1, Math.min(150, ageVal)),
        endRule: $('inputEndRule').value || 'birthday',
      });
      isOnboarding = false;
      $('settingsModal').classList.add('hidden');
      if (tg?.MainButton) tg.MainButton.show();
      updateTelegramBackButton();
      refreshAll();
    });

    // Goal / Celebration Modal
    $('addGoalFromCalBtn').addEventListener('click', () => openGoalModal(selectedDateStr, 'goal'));
    $('addCelebFromCalBtn').addEventListener('click', () => openGoalModal(selectedDateStr, 'celebration'));
    $('addGoalFromMainBtn').addEventListener('click', () => openGoalModal(toISODate(new Date()), 'goal'));
    $('addGoalFromTabBtn').addEventListener('click', () => openGoalModal(toISODate(new Date()), 'goal'));
    $('addCelebFromTabBtn').addEventListener('click', () => openGoalModal(toISODate(new Date()), 'celebration'));
    $('inputGoalType').addEventListener('change', (e) => {
      $('inputGoalTitle').placeholder = e.target.value === 'celebration' ? t().celebPlaceholder : t().goalPlaceholder;
    });
    $('closeGoalBtn').addEventListener('click', closeGoalModal);
    $('cancelGoalBtn').addEventListener('click', closeGoalModal);
    $('goalBackdrop').addEventListener('click', closeGoalModal);

    $('goalForm').addEventListener('submit', (e) => {
      e.preventDefault();
      const kind = $('inputGoalType').value;
      const title = $('inputGoalTitle').value.trim();
      const date = goalDatePicker.getValue();
      if (!date) {
        goalDatePicker.showError(t().dateErrIncomplete);
        goalDatePicker.focusFirstEmpty();
        return;
      }
      if (!title) return;

      haptic.success();
      const id = `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      if (kind === 'celebration') {
        celebrations.push({ id, title, date });
        saveCelebrations();
      } else {
        goals.push({ id, title, date });
        saveGoals();
      }
      closeGoalModal();
      refreshAll();
    });

    // Close Circle & Private Encrypted Codes
    $('openCircleBtn').addEventListener('click', openCircleModal);
    $('closeCircleBtn').addEventListener('click', closeCircleModal);
    $('circleBackdrop').addEventListener('click', closeCircleModal);

    $('unlockCodeForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const code = $('inputUnlockCode').value.trim();
      const pin = $('inputUnlockPin').value;
      $('unlockError').classList.add('hidden');

      try {
        const data = await decryptPrivatePayload(code, pin);
        if (!data.birthDate || !data.targetAge) throw new Error('invalid payload');
        haptic.success();
        const entry = {
          id: `${Date.now()}`,
          name: data.name || 'Friend',
          birthDate: data.birthDate,
          targetAge: Number(data.targetAge),
          endRule: data.endRule || 'birthday',
        };
        circle.push(entry);
        saveCircle();
        $('inputUnlockCode').value = '';
        $('inputUnlockPin').value = '';
        isViewingShared = true;
        activeProfileName = entry.name;
        settings = { ...entry, lang: ownSettings.lang };
        closeCircleModal();
        refreshAll();
      } catch (_) {
        $('unlockError').textContent = t().unlockErrInvalid;
        $('unlockError').classList.remove('hidden');
      }
    });

    $('createCodeForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const name = $('inputShareName').value.trim();
      const pin = $('inputCreatePin').value;
      if (!name || !pin) return;

      haptic.success();
      const code = await encryptPrivatePayload(
        {
          name,
          birthDate: ownSettings.birthDate,
          targetAge: ownSettings.targetAge,
          endRule: ownSettings.endRule,
        },
        pin
      );
      $('generatedCodeText').textContent = code;
      $('generatedCodeBox').classList.remove('hidden');
    });

    $('copyPrivateCodeBtn').addEventListener('click', async () => {
      const code = $('generatedCodeText').textContent;
      if (!code) return;
      try {
        await navigator.clipboard.writeText(code);
        $('copyPrivateCodeBtn').textContent = t().copiedLink;
        setTimeout(() => {
          $('copyPrivateCodeBtn').textContent = t().copyBtn;
        }, 2000);
      } catch (_) { }
    });
    // Global Escape + Tab focus trap for open modals
    document.addEventListener('keydown', (e) => {
      const modalEl = getTopOpenModal();
      if (!modalEl) return;

      if (e.key === 'Escape') {
        if (modalEl.id === 'cardModal') closeCardModal();
        else if (modalEl.id === 'goalModal') closeGoalModal();
        else if (modalEl.id === 'circleModal') closeCircleModal();
        else if (modalEl.id === 'settingsModal' && !isOnboarding) closeModal();
        return;
      }

      if (e.key === 'Tab') {
        const focusables = getFocusableIn(modalEl);
        if (!focusables.length) return;
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    });
  }

  function updateSharedBanner() {
    const banner = $('sharedBanner');
    if (isViewingShared) {
      const b = parseISODate(settings.birthDate);
      $('sharedBannerText').textContent = t().viewingShared(formatDate(b), settings.targetAge, activeProfileName);
      banner.classList.remove('hidden');
    } else {
      banner.classList.add('hidden');
    }
  }

  function refreshAll() {
    applyStaticTranslations();
    updateSharedBanner();
    updateTelegramMainButton();
    updateTicker();
    renderMainGoals();
    populateCalendarSelectors();
    renderCalendar();
    inspectDate(parseISODate(selectedDateStr));
    renderYearsGrid();
    renderMilestones();
    if ($('panel-weeks').classList.contains('active')) renderWeeksCanvas();
  }

  function init() {
    if (tg) {
      tg.ready();
      tg.expand();
      applyTelegramTheme();
      tg.onEvent?.('themeChanged', applyTelegramTheme);
      const firstName = tg.initDataUnsafe?.user?.first_name;
      if (firstName) {
        $('userBadge').textContent = firstName;
      }
      setupTelegramMainButton();
      setupTelegramBackButton();
    }

    bindEvents();
    loadDailyHolidays();
    loadAllData(() => {
      refreshAll();
      setInterval(updateTicker, 1000);
      if (!isViewingShared && !hasConfigured) {
        openModal(true);
      }
    });
  }

  init();
})();
