(() => {
  const tg = window.Telegram?.WebApp;

  const DEFAULT_SETTINGS = {
    birthDate: '1985-08-07',
    targetAge: 90,
    endRule: 'birthday', // 'birthday' | 'year_end'
    lang: 'uk', // 'uk' | 'en'
  };

  const STORAGE_KEY = 'memento_life_tma_v2';
  const MS_PER_DAY = 86400000;

  // Optional: set your bot/app slug (e.g. 'my_life_countdown_bot/countdown') for deep links
  const TELEGRAM_APP_PATH = '';

  const I18N = {
    uk: {
      appTitle: 'Відлік життя',
      langSwitchBtn: 'EN',
      useMine: 'Мої дати',
      createMine: 'Створити свій',
      onboardingTitle: 'Налаштуйте свій відлік',
      onboardingNote: 'Введіть вашу дату народження та скільки років плануєте прожити, щоб запустити персональний відлік.',
      startBtn: 'Почати відлік',
      viewingShared: (dateStr, age) => `Спільний перегляд: ${dateStr} • ${age} р.`,
      remainingUntil: (dateStr) => `ЗАЛИШИЛОСЯ ДО <strong>${dateStr.toUpperCase()}</strong>`,
      livedSince: (dateStr) => `ПРОЖИТО ВІД <strong>${dateStr.toUpperCase()}</strong>`,
      modeRemaining: 'Залишилось',
      modeLived: 'Прожито',
      units: ['РОКІВ', 'МІС', 'ДНІВ', 'ГОД', 'ХВ', 'СЕК'],
      daysLeft: 'Днів залишилось',
      weeksLeft: 'Тижнів залишилось',
      remainingLabel: 'Залишилось',
      daysLived: 'Днів прожито',
      weeksLived: 'Тижнів прожито',
      livedLabel: 'Прожито',
      weekShort: (w, d) => `${w}т ${d}д`,
      bornMeta: (dateStr) => `Народження: ${dateStr}`,
      livedPctMeta: (pct) => `${pct}% прожито`,
      tabs: { calendar: 'Календар', years: 'Роки життя', weeks: 'Тижні життя', milestones: 'Віхи' },
      jumps: { birth: 'Народження', today: 'Сьогодні', end: 'Кінець' },
      weekdays: ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Нд'],
      monthsShort: ['січ', 'лют', 'бер', 'квіт', 'трав', 'черв', 'лип', 'серп', 'вер', 'жовт', 'лист', 'груд'],
      monthsFull: [
        'Січень', 'Лютий', 'Березень', 'Квітень', 'Травень', 'Червень',
        'Липень', 'Серпень', 'Вересень', 'Жовтень', 'Листопад', 'Грудень',
      ],
      beforeBirth: (d) => `${d} днів до вашого народження.`,
      afterEnd: (d) => `${d} днів після цільової дати.`,
      dayInspector: (dayNum, age, daysLeft, wLeft, dRem) =>
        `День #${dayNum} життя (Вік ${age}) • Залишилось ${daysLeft} дн. (${wLeft}т ${dRem}д).`,
      yearsPanelTitle: 'Кожен квадрат = 1 рік життя',
      legendLived: 'Прожито',
      legendNow: 'Зараз',
      legendLeft: 'Попереду',
      yearTapTitle: 'Оберіть рік',
      yearTapSub: 'Натисніть на рік, щоб побачити дати та залишок часу.',
      yearStatus: { lived: 'Прожито', current: 'Поточний рік', future: 'Майбутній рік' },
      yearTitle: (age, y1, y2, status) => `Вік ${age} (${y1}–${y2}) • ${status}`,
      yearSubFuture: (d1, d2, days) => `${d1} → ${d2} • Почнеться через ${days} дн.`,
      yearSubCurrent: (d1, d2, days) => `${d1} → ${d2} • Залишилось ${days} дн. у цьому році.`,
      yearSubLived: (d1, d2) => `${d1} → ${d2} • Завершено.`,
      weeksTitle: (total) => `Кожна крапка = 1 тиждень (усього ${total})`,
      weekTapTitle: 'Натисніть на будь-який тиждень',
      weekTapSub: 'Перегляньте точні дати тижня та ваш вік.',
      weekStatus: { lived: 'Прожито', current: 'Поточний тиждень', future: 'Майбутній тиждень' },
      weekTitle: (r, w, idx, status) => `Рік ${r}, Тиждень ${w} (Тиждень #${idx}) • ${status}`,
      milestonesTitle: 'Ключові віхи життя',
      milestoneDays: (d) => `${d} прожитих днів`,
      milestoneHalf: '50% тривалості життя',
      milestoneBday: (age) => `${age}-й день народження`,
      daysAgo: (d) => `${d} дн. тому`,
      inDays: (d) => `через ${d} дн.`,
      settingsTitle: 'Налаштування відліку',
      fieldLang: 'Мова / Language',
      fieldBirth: 'Дата народження',
      fieldAge: 'Цільова тривалість життя (років)',
      fieldRule: 'Правило кінцевої дати',
      optRuleBirthday: 'У цільовий день народження (напр. 7 серп 2075)',
      optRuleYearEnd: 'Кінець цільового року (перед 91-річчям)',
      resetBtn: 'Скинути',
      saveBtn: 'Зберегти',
      mainBtnShare: 'Поділитися відліком',
      shareText: (days, weeks, endStr) =>
        `⏳ Мені залишилось ${days} днів (${weeks} тижнів) до ${endStr}. Перевір свій відлік:`,
    },
    en: {
      appTitle: 'Life Countdown',
      langSwitchBtn: 'UK',
      useMine: 'Use Mine',
      createMine: 'Create Mine',
      onboardingTitle: 'Set Up Your Countdown',
      onboardingNote: 'Enter your date of birth and how many years you want to live to start your personal countdown.',
      startBtn: 'Start Countdown',
      viewingShared: (dateStr, age) => `Viewing shared: ${dateStr} • Age ${age}`,
      remainingUntil: (dateStr) => `TIME REMAINING UNTIL <strong>${dateStr.toUpperCase()}</strong>`,
      livedSince: (dateStr) => `TIME LIVED SINCE <strong>${dateStr.toUpperCase()}</strong>`,
      modeRemaining: 'Remaining',
      modeLived: 'Lived',
      units: ['YRS', 'MOS', 'DAYS', 'HRS', 'MIN', 'SEC'],
      daysLeft: 'Days Left',
      weeksLeft: 'Weeks Left',
      remainingLabel: 'Remaining',
      daysLived: 'Days Lived',
      weeksLived: 'Weeks Lived',
      livedLabel: 'Lived',
      weekShort: (w, d) => `${w}w ${d}d`,
      bornMeta: (dateStr) => `Born ${dateStr}`,
      livedPctMeta: (pct) => `${pct}% lived`,
      tabs: { calendar: 'Calendar', years: 'Life Years', weeks: 'Life Weeks', milestones: 'Milestones' },
      jumps: { birth: 'Birth', today: 'Today', end: 'End Date' },
      weekdays: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
      monthsShort: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
      monthsFull: [
        'January', 'February', 'March', 'April', 'May', 'June',
        'July', 'August', 'September', 'October', 'November', 'December',
      ],
      beforeBirth: (d) => `${d} days before your birth.`,
      afterEnd: (d) => `${d} days after your target end date.`,
      dayInspector: (dayNum, age, daysLeft, wLeft, dRem) =>
        `Day #${dayNum} of life (Age ${age}) • ${daysLeft} days (${wLeft}w ${dRem}d) remaining.`,
      yearsPanelTitle: 'Each square = 1 year of life',
      legendLived: 'Lived',
      legendNow: 'Now',
      legendLeft: 'Left',
      yearTapTitle: 'Tap a year',
      yearTapSub: 'Inspect age, dates, and remaining time for any year.',
      yearStatus: { lived: 'Lived', current: 'Current Year', future: 'Future Year' },
      yearTitle: (age, y1, y2, status) => `Age ${age} (${y1}–${y2}) • ${status}`,
      yearSubFuture: (d1, d2, days) => `${d1} → ${d2} • Starts in ${days} days.`,
      yearSubCurrent: (d1, d2, days) => `${d1} → ${d2} • ${days} days left in this year.`,
      yearSubLived: (d1, d2) => `${d1} → ${d2} • Completed.`,
      weeksTitle: (total) => `Each dot = 1 week (${total} weeks total)`,
      weekTapTitle: 'Tap any week on the grid',
      weekTapSub: 'See the exact week dates and your age during that week.',
      weekStatus: { lived: 'Lived', current: 'Current Week', future: 'Future Week' },
      weekTitle: (r, w, idx, status) => `Year ${r}, Week ${w} (Week #${idx}) • ${status}`,
      milestonesTitle: 'Key Life Milestones',
      milestoneDays: (d) => `${d} Days Lived`,
      milestoneHalf: '50% of Lifespan',
      milestoneBday: (age) => `${age}th Birthday`,
      daysAgo: (d) => `${d}d ago`,
      inDays: (d) => `in ${d}d`,
      settingsTitle: 'Countdown Settings',
      fieldLang: 'Language / Мова',
      fieldBirth: 'Birth Date',
      fieldAge: 'Target Lifespan (Years)',
      fieldRule: 'End Date Rule',
      optRuleBirthday: 'On target birthday (e.g. Aug 7, 2075)',
      optRuleYearEnd: 'End of target year (day before 91st)',
      resetBtn: 'Reset Default',
      saveBtn: 'Save',
      mainBtnShare: 'Share My Countdown',
      shareText: (days, weeks, endStr) =>
        `⏳ I have ${days} days (${weeks} weeks) left until ${endStr}. Check yours:`,
    },
  };

  const haptic = {
    tap: () => tg?.HapticFeedback?.impactOccurred?.('light'),
    select: () => tg?.HapticFeedback?.selectionChanged?.(),
    success: () => tg?.HapticFeedback?.notificationOccurred?.('success'),
  };

  let ownSettings = { ...DEFAULT_SETTINGS };
  let settings = { ...DEFAULT_SETTINGS };
  let hasConfigured = false;
  let isViewingShared = false;
  let isOnboarding = false;
  let countdownMode = 'remaining';
  let viewYear = new Date().getFullYear();
  let viewMonth = new Date().getMonth();
  let selectedDateStr = toISODate(new Date());
  let selectedYearIndex = null;
  let selectedWeekIndex = null;

  const $ = (id) => document.getElementById(id);
  const t = () => I18N[ownSettings.lang] || I18N.uk;

  function parseISODate(str) {
    const [y, m, d] = str.split('-').map(Number);
    return new Date(y, m - 1, d, 0, 0, 0, 0);
  }

  function toISODate(d) {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  function utcDayNumber(d) {
    return Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / MS_PER_DAY);
  }

  function diffDays(a, b) {
    return utcDayNumber(b) - utcDayNumber(a);
  }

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

  function getEndDate(cfg) {
    const b = parseISODate(cfg.birthDate);
    const extraYear = cfg.endRule === 'year_end' ? 1 : 0;
    return new Date(b.getFullYear() + Number(cfg.targetAge) + extraYear, b.getMonth(), b.getDate(), 0, 0, 0, 0);
  }

  function calendarDiff(start, end) {
    if (end <= start) {
      return { years: 0, months: 0, days: 0, hours: 0, minutes: 0, seconds: 0 };
    }

    let years = end.getFullYear() - start.getFullYear();
    let months = end.getMonth() - start.getMonth();
    let days = end.getDate() - start.getDate();
    let hours = end.getHours() - start.getHours();
    let minutes = end.getMinutes() - start.getMinutes();
    let seconds = end.getSeconds() - start.getSeconds();

    if (seconds < 0) {
      seconds += 60;
      minutes -= 1;
    }
    if (minutes < 0) {
      minutes += 60;
      hours -= 1;
    }
    if (hours < 0) {
      hours += 24;
      days -= 1;
    }
    if (days < 0) {
      const prevMonthDays = new Date(end.getFullYear(), end.getMonth(), 0).getDate();
      days += prevMonthDays;
      months -= 1;
    }
    if (months < 0) {
      months += 12;
      years -= 1;
    }

    return { years, months, days, hours, minutes, seconds };
  }

  function parseSharedParams() {
    const raw =
      tg?.initDataUnsafe?.start_param ||
      new URLSearchParams(window.location.search).get('startapp') ||
      '';
    const match = raw.match(/^(\d{4}-\d{2}-\d{2})_(\d{1,3})_([by])$/);
    if (!match) return null;
    const [, birthDate, ageStr, ruleChar] = match;
    const targetAge = Math.max(1, Math.min(150, Number(ageStr)));
    return {
      birthDate,
      targetAge,
      endRule: ruleChar === 'y' ? 'year_end' : 'birthday',
    };
  }

  function encodeShareParam(cfg) {
    const r = cfg.endRule === 'year_end' ? 'y' : 'b';
    return `${cfg.birthDate}_${cfg.targetAge}_${r}`;
  }

  function loadSettings(cb) {
    try {
      const local = localStorage.getItem(STORAGE_KEY);
      if (local) {
        ownSettings = { ...DEFAULT_SETTINGS, ...JSON.parse(local) };
        hasConfigured = true;
      }
    } catch (_) {}

    const applyInitial = () => {
      const shared = parseSharedParams();
      if (shared) {
        isViewingShared = true;
        settings = { ...shared, lang: ownSettings.lang };
      } else {
        isViewingShared = false;
        settings = { ...ownSettings };
      }
      cb();
    };

    if (tg?.CloudStorage?.getItem) {
      tg.CloudStorage.getItem(STORAGE_KEY, (err, val) => {
        if (!err && val) {
          try {
            ownSettings = { ...DEFAULT_SETTINGS, ...JSON.parse(val) };
            hasConfigured = true;
          } catch (_) {}
        }
        applyInitial();
      });
    } else {
      applyInitial();
    }
  }

  function saveSettings(newSettings) {
    ownSettings = { ...ownSettings, ...newSettings };
    hasConfigured = true;
    isViewingShared = false;
    settings = { ...ownSettings };
    const raw = JSON.stringify(ownSettings);
    try {
      localStorage.setItem(STORAGE_KEY, raw);
    } catch (_) {}
    if (tg?.CloudStorage?.setItem) {
      try {
        tg.CloudStorage.setItem(STORAGE_KEY, raw);
      } catch (_) {}
    }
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

    $('tabCalendar').textContent = dict.tabs.calendar;
    $('tabYears').textContent = dict.tabs.years;
    $('tabWeeks').textContent = dict.tabs.weeks;
    $('tabMilestones').textContent = dict.tabs.milestones;

    $('jumpBirth').textContent = dict.jumps.birth;
    $('jumpToday').textContent = dict.jumps.today;
    $('jumpEnd').textContent = dict.jumps.end;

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

    if (tg?.MainButton) {
      tg.MainButton.setText(dict.mainBtnShare);
    }
  }

  function updateTicker() {
    const dict = t();
    const now = new Date();
    const birth = parseISODate(settings.birthDate);
    const end = getEndDate(settings);

    const totalMs = Math.max(1, end.getTime() - birth.getTime());
    const elapsedMs = Math.max(0, Math.min(totalMs, now.getTime() - birth.getTime()));

    const livedPct = (elapsedMs / totalMs) * 100;
    const remainPct = Math.max(0, 100 - livedPct);

    const breakdown = countdownMode === 'remaining'
      ? calendarDiff(now, end)
      : calendarDiff(birth, now);

    $('tickYears').textContent = String(breakdown.years).padStart(2, '0');
    $('tickMonths').textContent = String(breakdown.months).padStart(2, '0');
    $('tickDays').textContent = String(breakdown.days).padStart(2, '0');
    $('tickHours').textContent = String(breakdown.hours).padStart(2, '0');
    $('tickMins').textContent = String(breakdown.minutes).padStart(2, '0');
    $('tickSecs').textContent = String(breakdown.seconds).padStart(2, '0');

    const totalDaysLeft = Math.max(0, diffDays(now, end));
    const totalDaysLived = Math.max(0, diffDays(birth, now));

    if (countdownMode === 'remaining') {
      $('countdownModeLabel').innerHTML = dict.remainingUntil(formatDate(end));
      $('toggleModeBtn').textContent = dict.modeRemaining;
      const w = Math.floor(totalDaysLeft / 7);
      const d = totalDaysLeft % 7;
      $('statDays').textContent = formatNum(totalDaysLeft);
      $('statDaysLabel').textContent = dict.daysLeft;
      $('statWeeks').textContent = dict.weekShort(formatNum(w), d);
      $('statWeeksLabel').textContent = dict.weeksLeft;
      $('statPercent').textContent = `${remainPct.toFixed(2)}%`;
      $('statPercentLabel').textContent = dict.remainingLabel;
    } else {
      $('countdownModeLabel').innerHTML = dict.livedSince(formatDate(birth));
      $('toggleModeBtn').textContent = dict.modeLived;
      const w = Math.floor(totalDaysLived / 7);
      const d = totalDaysLived % 7;
      $('statDays').textContent = formatNum(totalDaysLived);
      $('statDaysLabel').textContent = dict.daysLived;
      $('statWeeks').textContent = dict.weekShort(formatNum(w), d);
      $('statWeeksLabel').textContent = dict.weeksLived;
      $('statPercent').textContent = `${livedPct.toFixed(2)}%`;
      $('statPercentLabel').textContent = dict.livedLabel;
    }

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
        items.push({ name: dict.milestoneDays(formatNum(d)), date: dt });
      }
    });

    const halfDate = new Date(birth.getFullYear(), birth.getMonth(), birth.getDate() + Math.floor(totalDays / 2));
    items.push({ name: dict.milestoneHalf, date: halfDate });

    for (let age = 40; age <= Number(settings.targetAge); age += 10) {
      const dt = new Date(birth.getFullYear() + age, birth.getMonth(), birth.getDate());
      items.push({ name: dict.milestoneBday(age), date: dt });
    }

    items.sort((a, b) => a.date - b.date);

    const list = $('milestonesList');
    list.innerHTML = '';

    items.forEach((m) => {
      const delta = diffDays(now, m.date);
      const passed = delta < 0;
      const el = document.createElement('div');
      el.className = `milestone-item ${passed ? 'passed' : ''}`;
      el.innerHTML = `
        <div>
          <div class="milestone-name">${m.name}</div>
          <div class="milestone-date">${formatDate(m.date)}</div>
        </div>
        <div class="milestone-delta">${passed ? dict.daysAgo(formatNum(Math.abs(delta))) : dict.inDays(formatNum(delta))}</div>
      `;
      list.appendChild(el);
    });
  }

  function setupTelegramMainButton() {
    if (!tg?.MainButton) return;
    tg.MainButton.setText(t().mainBtnShare);
    tg.MainButton.show();
    tg.MainButton.onClick(() => {
      haptic.tap();
      const dict = t();
      const now = new Date();
      const end = getEndDate(settings);
      const daysLeft = Math.max(0, diffDays(now, end));
      const weeksLeft = Math.floor(daysLeft / 7);
      const param = encodeShareParam(settings);
      const shareUrl = TELEGRAM_APP_PATH
        ? `https://t.me/${TELEGRAM_APP_PATH}?startapp=${param}`
        : `${window.location.origin}${window.location.pathname}?startapp=${param}`;
      const text = dict.shareText(formatNum(daysLeft), formatNum(weeksLeft), formatDate(end));
      tg.openTelegramLink(`https://t.me/share/url?url=${encodeURIComponent(shareUrl)}&text=${encodeURIComponent(text)}`);
    });
  }

  function openModal(mandatory = false) {
    isOnboarding = mandatory;
    haptic.tap();
    $('inputLang').value = ownSettings.lang;
    $('inputBirthDate').value = mandatory ? '' : ownSettings.birthDate;
    $('inputTargetAge').value = mandatory ? '' : ownSettings.targetAge;
    $('inputEndRule').value = ownSettings.endRule;

    $('closeSettingsBtn').classList.toggle('hidden', mandatory);
    $('resetSettingsBtn').classList.toggle('hidden', mandatory);
    $('onboardingNote').classList.toggle('hidden', !mandatory);
    applyStaticTranslations();
    $('settingsModal').classList.remove('hidden');
  }

  function closeModal() {
    if (isOnboarding) return;
    $('settingsModal').classList.add('hidden');
  }

  function bindEvents() {
    $('langToggleBtn').addEventListener('click', () => {
      haptic.tap();
      const nextLang = ownSettings.lang === 'uk' ? 'en' : 'uk';
      ownSettings.lang = nextLang;
      settings.lang = nextLang;
      if (hasConfigured) {
        try {
          localStorage.setItem(STORAGE_KEY, JSON.stringify(ownSettings));
        } catch (_) {}
        if (tg?.CloudStorage?.setItem) {
          try {
            tg.CloudStorage.setItem(STORAGE_KEY, JSON.stringify(ownSettings));
          } catch (_) {}
        }
      }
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
      settings = { ...ownSettings };
      refreshAll();
    });

    $('openSettingsBtn').addEventListener('click', () => openModal(false));
    $('closeSettingsBtn').addEventListener('click', closeModal);
    $('settingsBackdrop').addEventListener('click', closeModal);

    $('resetSettingsBtn').addEventListener('click', () => {
      haptic.tap();
      saveSettings(DEFAULT_SETTINGS);
      isOnboarding = false;
      closeModal();
      refreshAll();
    });

    $('settingsForm').addEventListener('submit', (e) => {
      e.preventDefault();
      const birthVal = $('inputBirthDate').value;
      const ageVal = Number($('inputTargetAge').value);
      if (!birthVal || !ageVal) return;

      haptic.success();
      saveSettings({
        lang: $('inputLang').value === 'en' ? 'en' : 'uk',
        birthDate: birthVal,
        targetAge: Math.max(1, Math.min(150, ageVal)),
        endRule: $('inputEndRule').value || 'birthday',
      });
      isOnboarding = false;
      $('settingsModal').classList.add('hidden');
      refreshAll();
    });
  }

  function updateSharedBanner() {
    const banner = $('sharedBanner');
    if (isViewingShared) {
      const b = parseISODate(settings.birthDate);
      $('sharedBannerText').textContent = t().viewingShared(formatDate(b), settings.targetAge);
      banner.classList.remove('hidden');
    } else {
      banner.classList.add('hidden');
    }
  }

  function refreshAll() {
    applyStaticTranslations();
    updateSharedBanner();
    updateTicker();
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
      const firstName = tg.initDataUnsafe?.user?.first_name;
      if (firstName) {
        $('userBadge').textContent = firstName;
      }
      setupTelegramMainButton();
    }

    loadSettings(() => {
      bindEvents();
      refreshAll();
      setInterval(updateTicker, 1000);
      if (!isViewingShared && !hasConfigured) {
        openModal(true);
      }
    });
  }

  init();
})();
