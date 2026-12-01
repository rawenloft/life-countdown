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
  const MS_PER_DAY = 86400000;

  // Set your @BotFather /newapp slug here (e.g. 'my_life_countdown_bot/countdown') for native Telegram deep links
  const TELEGRAM_APP_PATH = 'my_life_count_bot/live_life';

  const I18N = {
    uk: {
      appTitle: 'Відлік життя',
      langSwitchBtn: 'EN',
      useMine: 'Мої дати',
      createMine: 'Створити свій',
      onboardingTitle: 'Налаштуйте свій відлік',
      onboardingNote: 'Введіть вашу дату народження та скільки років плануєте прожити, щоб запустити персональний відлік.',
      startBtn: 'Почати відлік',
      viewingShared: (dateStr, age, name) =>
        name ? `👤 ${name}: ${dateStr} • ${age} р.` : `Спільний перегляд: ${dateStr} • ${age} р.`,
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
      relSummers: (n, lived) => (lived ? `☀️ ${n} літ прожито` : `☀️ ~${n} літ`),
      relWeekends: (n, lived) => (lived ? `🌅 ${n} вихідних` : `🌅 ~${n} вихідних`),
      relNewYears: (n, lived) => (lived ? `✨ ${n} Нових років` : `✨ ~${n} Нових років`),
      exportCardBtn: '🖼 Картка',
      browserShareBtn: '🔗 Поділитися',
      mainGoalsTitle: '🎯 Найближчі цілі',
      goalFilterTop3: 'Топ 3',
      goalFilter3m: '3 міс',
      mainGoalsEmpty: 'Додайте життєву ціль, щоб бачити її тут.',
      mainGoalsEmpty3m: 'Немає цілей на найближчі 3 місяці.',
      cardModalTitle: 'Ваша картка',
      backBtn: 'Назад',
      downloadCardBtn: 'Зберегти / Поділитися',
      copiedLink: '✓ Скопійовано',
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
      addGoalShort: '+ Ціль',
      addCelebShort: '+ Свято',
      addGoalTab: '+ Ціль',
      addCelebTab: '+ Свято',
      goalModalTitle: 'Додати подію',
      fieldGoalType: 'Тип',
      optTypeGoal: '🎯 Життєва ціль',
      optTypeCeleb: '🎉 Щорічне свято / річниця',
      fieldGoalTitle: 'Назва',
      goalPlaceholder: 'Наприклад: Подорож до Японії',
      celebPlaceholder: 'Наприклад: Річниця весілля',
      fieldGoalDate: 'Дата',
      cancelBtn: 'Скасувати',
      addBtn: 'Додати',
      celebSummary: (left, annivNum) =>
        annivNum > 0 ? `${annivNum}-та річниця • Залишилось ${left} святкувань` : `Залишилось ${left} святкувань`,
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
      milestonesTitle: 'Ключові віхи, свята та цілі',
      milestoneDays: (d) => `${d} прожитих днів`,
      milestoneHalf: '50% тривалості життя',
      milestoneBday: (age) => `${age}-й день народження`,
      daysAgo: (d) => `${d} дн. тому`,
      inDays: (d) => `через ${d} дн.`,
      settingsTitle: 'Налаштування відліку',
      fieldLang: 'Мова / Language',
      fieldBirth: 'Дата народження',
      fieldAge: 'До скількох років плануєте жити',
      fieldRule: 'Правило кінцевої дати',
      optRuleBirthday: 'У цільовий день народження (напр. 7 серп 2075)',
      optRuleYearEnd: 'Кінець цільового року (перед 91-річчям)',
      resetBtn: 'Скинути',
      saveBtn: 'Зберегти',
      mainBtnShare: 'Поділитися відліком',
      shareText: (days, weeks, endStr) =>
        `⏳ Мені залишилось ${days} днів (${weeks} тижнів) до ${endStr}. Перевір свій відлік:`,
      cardTitle: 'ВІДЛІК ЖИТТЯ',
      cardDaysLeft: 'ДНІВ ЗАЛИШИЛОСЬ',
      cardWeeksLeft: 'ТИЖНІВ ЗАЛИШИЛОСЬ',
      cardLived: (pct) => `${pct}% прожито`,
      circleModalTitle: '👥 Близькі люди (приватно)',
      circleEmpty: 'Ще нікого не додано. Розблокуйте приватний код нижче.',
      circleYou: 'Мої дати (Ви)',
      unlockSubhead: '🔓 Додати за приватним кодом',
      fieldUnlockCode: 'Приватний код (ML1-...)',
      fieldUnlockPin: 'Секретний пароль',
      unlockSubmitBtn: 'Розблокувати та зберегти',
      unlockErrInvalid: 'Невірний код або пароль.',
      createCodeSubhead: '🔐 Поділитися своїми даними приватно',
      fieldShareName: "Ваше ім'я (для близької людини)",
      fieldCreatePin: 'Придумайте секретний пароль',
      createCodeBtn: 'Згенерувати приватний код',
      copyBtn: 'Копіювати',
      dateDayPlaceholder: 'День',
      dateMonthPlaceholder: 'Місяць',
      dateYearPlaceholder: 'Рік',
      dateErrIncomplete: 'Оберіть день, місяць та рік.',
      dateErrFutureBirth: 'Дата народження не може бути в майбутньому.',
    },
    en: {
      appTitle: 'Life Countdown',
      langSwitchBtn: 'UK',
      useMine: 'Use Mine',
      createMine: 'Create Mine',
      onboardingTitle: 'Set Up Your Countdown',
      onboardingNote: 'Enter your date of birth and how many years you want to live to start your personal countdown.',
      startBtn: 'Start Countdown',
      viewingShared: (dateStr, age, name) =>
        name ? `👤 ${name}: ${dateStr} • Age ${age}` : `Viewing shared: ${dateStr} • Age ${age}`,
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
      relSummers: (n, lived) => (lived ? `☀️ ${n} summers lived` : `☀️ ~${n} summers`),
      relWeekends: (n, lived) => (lived ? `🌅 ${n} weekends` : `🌅 ~${n} weekends`),
      relNewYears: (n, lived) => (lived ? `✨ ${n} New Years` : `✨ ~${n} New Years`),
      exportCardBtn: '🖼 View Card',
      browserShareBtn: '🔗 Share',
      mainGoalsTitle: '🎯 Upcoming Goals',
      goalFilterTop3: 'Top 3',
      goalFilter3m: '3 mo',
      mainGoalsEmpty: 'Add a life goal to track it right here.',
      mainGoalsEmpty3m: 'No goals in the next 3 months.',
      cardModalTitle: 'Your Summary Card',
      backBtn: 'Back',
      downloadCardBtn: 'Save / Share',
      copiedLink: '✓ Copied',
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
      addGoalShort: '+ Goal',
      addCelebShort: '+ Event',
      addGoalTab: '+ Goal',
      addCelebTab: '+ Celebration',
      goalModalTitle: 'Add Event',
      fieldGoalType: 'Type',
      optTypeGoal: '🎯 Life Goal',
      optTypeCeleb: '🎉 Annual Celebration / Anniversary',
      fieldGoalTitle: 'Title',
      goalPlaceholder: 'e.g. Visit Japan',
      celebPlaceholder: 'e.g. Wedding Anniversary',
      fieldGoalDate: 'Date',
      cancelBtn: 'Cancel',
      addBtn: 'Add',
      celebSummary: (left, annivNum) =>
        annivNum > 0 ? `#${annivNum} anniversary • ${left} celebrations left` : `${left} celebrations left`,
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
      milestonesTitle: 'Key Milestones, Celebrations & Goals',
      milestoneDays: (d) => `${d} Days Lived`,
      milestoneHalf: '50% of Lifespan',
      milestoneBday: (age) => `${age}th Birthday`,
      daysAgo: (d) => `${d}d ago`,
      inDays: (d) => `in ${d}d`,
      settingsTitle: 'Countdown Settings',
      fieldLang: 'Language / Мова',
      fieldBirth: 'Birth Date',
      fieldAge: 'Target Age (Years)',
      fieldRule: 'End Date Rule',
      optRuleBirthday: 'On target birthday (e.g. Aug 7, 2075)',
      optRuleYearEnd: 'End of target year (day before 91st)',
      resetBtn: 'Reset Default',
      saveBtn: 'Save',
      mainBtnShare: 'Share My Countdown',
      shareText: (days, weeks, endStr) =>
        `⏳ I have ${days} days (${weeks} weeks) left until ${endStr}. Check yours:`,
      cardTitle: 'LIFE COUNTDOWN',
      cardDaysLeft: 'DAYS REMAINING',
      cardWeeksLeft: 'WEEKS REMAINING',
      cardLived: (pct) => `${pct}% lived`,
      circleModalTitle: '👥 Close People (Private)',
      circleEmpty: 'No one added yet. Unlock a private code below.',
      circleYou: 'My Dates (You)',
      unlockSubhead: '🔓 Add via Private Code',
      fieldUnlockCode: 'Private Code (ML1-...)',
      fieldUnlockPin: 'Secret Passcode',
      unlockSubmitBtn: 'Unlock & Save',
      unlockErrInvalid: 'Invalid code or passcode.',
      createCodeSubhead: '🔐 Share Your Dates Privately',
      fieldShareName: 'Your Name (for your close one)',
      fieldCreatePin: 'Create a secret passcode',
      createCodeBtn: 'Generate Private Code',
      copyBtn: 'Copy',
      dateDayPlaceholder: 'Day',
      dateMonthPlaceholder: 'Month',
      dateYearPlaceholder: 'Year',
      dateErrIncomplete: 'Please select day, month, and year.',
      dateErrFutureBirth: 'Birth date cannot be in the future.',
    },
  };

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
  let birthDatePicker = null;
  let goalDatePicker = null;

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

  function countSeasonalMilestones(start, end) {
    if (end <= start) return { summers: 0, newYears: 0 };
    let summers = 0;
    let newYears = 0;
    for (let y = start.getFullYear(); y <= end.getFullYear(); y++) {
      const summer = new Date(y, 5, 21);
      if (summer > start && summer <= end) summers += 1;
      const ny = new Date(y, 0, 1);
      if (ny > start && ny <= end) newYears += 1;
    }
    return { summers, newYears };
  }

  function getCelebrationStats(origDateStr, now, endDate) {
    const orig = parseISODate(origDateStr);
    const m = orig.getMonth();
    const d = orig.getDate();
    const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());

    let nextYear = now.getFullYear();
    let nextDate = new Date(nextYear, m, d);
    if (nextDate < todayStart) {
      nextYear += 1;
      nextDate = new Date(nextYear, m, d);
    }

    let remainingCount = 0;
    for (let y = nextYear; y <= endDate.getFullYear(); y++) {
      const occ = new Date(y, m, d);
      if (occ >= todayStart && occ <= endDate) remainingCount += 1;
    }

    const annivNum = Math.max(0, nextDate.getFullYear() - orig.getFullYear());
    return { nextDate, remainingCount, annivNum };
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

  // AES-GCM encryption/decryption with PBKDF2 for private close-circle codes
  function toBase64Url(bytes) {
    let bin = '';
    bytes.forEach((b) => (bin += String.fromCharCode(b)));
    return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }

  function fromBase64Url(str) {
    const pad = str.length % 4 === 0 ? '' : '='.repeat(4 - (str.length % 4));
    const bin = atob(str.replace(/-/g, '+').replace(/_/g, '/') + pad);
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }

  async function deriveKey(pin, salt) {
    const enc = new TextEncoder();
    const keyMat = await crypto.subtle.importKey('raw', enc.encode(pin), 'PBKDF2', false, ['deriveKey']);
    return crypto.subtle.deriveKey(
      { name: 'PBKDF2', salt, iterations: 50000, hash: 'SHA-256' },
      keyMat,
      { name: 'AES-GCM', length: 256 },
      false,
      ['encrypt', 'decrypt']
    );
  }

  async function encryptPrivatePayload(payload, pin) {
    const salt = crypto.getRandomValues(new Uint8Array(12));
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const key = await deriveKey(pin, salt);
    const data = new TextEncoder().encode(JSON.stringify(payload));
    const cipher = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, data));
    const combined = new Uint8Array(salt.length + iv.length + cipher.length);
    combined.set(salt, 0);
    combined.set(iv, 12);
    combined.set(cipher, 24);
    return `ML1-${toBase64Url(combined)}`;
  }

  async function decryptPrivatePayload(code, pin) {
    if (!code.startsWith('ML1-')) throw new Error('bad format');
    const bytes = fromBase64Url(code.slice(4));
    if (bytes.length < 28) throw new Error('too short');
    const salt = bytes.slice(0, 12);
    const iv = bytes.slice(12, 24);
    const cipher = bytes.slice(24);
    const key = await deriveKey(pin, salt);
    const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, key, cipher);
    return JSON.parse(new TextDecoder().decode(plain));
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

  function buildShareUrl(cfg) {
    const param = encodeShareParam(cfg);
    return TELEGRAM_APP_PATH
      ? `https://t.me/${TELEGRAM_APP_PATH}?startapp=${param}`
      : `${window.location.origin}${window.location.pathname}?startapp=${param}`;
  }

  function storageGet(key, cb) {
    let localVal = null;
    try {
      localVal = localStorage.getItem(key);
    } catch (_) { }

    const canUseCloud = isTelegramEnv && tg.isVersionAtLeast?.('6.9') && tg.CloudStorage?.getItem;
    if (canUseCloud) {
      let settled = false;
      const done = (val) => {
        if (settled) return;
        settled = true;
        cb(val);
      };
      const timer = setTimeout(() => done(localVal), 450);
      try {
        tg.CloudStorage.getItem(key, (err, val) => {
          clearTimeout(timer);
          done(!err && val ? val : localVal);
        });
      } catch (_) {
        clearTimeout(timer);
        done(localVal);
      }
    } else {
      cb(localVal);
    }
  }

  function storageSet(key, val) {
    try {
      localStorage.setItem(key, val);
    } catch (_) { }
    if (tg?.CloudStorage?.setItem) {
      try {
        tg.CloudStorage.setItem(key, val);
      } catch (_) { }
    }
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
      tg.MainButton.setText(dict.mainBtnShare);
    }

    birthDatePicker?.refreshLabels();
    goalDatePicker?.refreshLabels();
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
    selfEl.innerHTML = `
      <div>
        <div class="milestone-name">${dict.circleYou}</div>
        <div class="circle-meta">${formatDate(parseISODate(ownSettings.birthDate))} • ${ownSettings.targetAge}</div>
      </div>
    `;
    selfEl.addEventListener('click', () => {
      haptic.select();
      isViewingShared = false;
      activeProfileName = null;
      settings = { ...ownSettings };
      closeCircleModal();
      refreshAll();
    });
    list.appendChild(selfEl);

    if (!circle.length) {
      const empty = document.createElement('div');
      empty.className = 'main-goal-empty';
      empty.textContent = dict.circleEmpty;
      list.appendChild(empty);
      return;
    }

    circle.forEach((p) => {
      const el = document.createElement('div');
      el.className = `circle-item ${isViewingShared && activeProfileName === p.name ? 'active' : ''}`;

      const left = document.createElement('div');
      left.innerHTML = `
        <div class="milestone-name">👤 ${p.name}</div>
        <div class="circle-meta">${formatDate(parseISODate(p.birthDate))} • ${p.targetAge}</div>
      `;

      const delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.className = 'goal-del-btn';
      delBtn.textContent = '✕';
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

      el.appendChild(left);
      el.appendChild(delBtn);
      el.addEventListener('click', () => {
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
      });
      list.appendChild(el);
    });
  }

  function closeCardModal() {
    $('cardModal').classList.add('hidden');
    if (tg?.MainButton && !isOnboarding) tg.MainButton.show();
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
    applyStaticTranslations();
    $('settingsModal').classList.remove('hidden');
  }

  function closeModal() {
    if (isOnboarding) return;
    $('settingsModal').classList.add('hidden');
    if (tg?.MainButton) tg.MainButton.show();
  }

  function openGoalModal(defaultDateStr, type = 'goal') {
    haptic.tap();
    $('inputGoalType').value = type;
    $('inputGoalTitle').value = '';
    $('inputGoalTitle').placeholder = type === 'celebration' ? t().celebPlaceholder : t().goalPlaceholder;
    goalDatePicker.setValue(defaultDateStr || toISODate(new Date()));
    $('goalModal').classList.remove('hidden');
  }

  function closeGoalModal() {
    $('goalModal').classList.add('hidden');
  }

  function openCircleModal() {
    haptic.tap();
    if (tg?.MainButton) tg.MainButton.hide();
    $('unlockError').classList.add('hidden');
    $('generatedCodeBox').classList.add('hidden');
    renderCircleList();
    $('circleModal').classList.remove('hidden');
  }

  function closeCircleModal() {
    $('circleModal').classList.add('hidden');
    if (tg?.MainButton && !isOnboarding) tg.MainButton.show();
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
      const firstName = tg.initDataUnsafe?.user?.first_name;
      if (firstName) {
        $('userBadge').textContent = firstName;
      }
      setupTelegramMainButton();
    }

    bindEvents();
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
