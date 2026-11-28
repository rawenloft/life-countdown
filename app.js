(() => {
  const DEFAULT_SETTINGS = {
    birthDate: '1985-08-07',
    targetAge: 90,
    endRule: 'birthday', // 'birthday' | 'year_end'
  };

  const STORAGE_KEY = 'memento_life_tma_v1';
  const MS_PER_DAY = 86400000;
  const MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const MONTHS_FULL = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December',
  ];

  // Telegram WebApp wrapper
  const tg = window.Telegram?.WebApp;
  const haptic = {
    tap: () => tg?.HapticFeedback?.impactOccurred?.('light'),
    select: () => tg?.HapticFeedback?.selectionChanged?.(),
    success: () => tg?.HapticFeedback?.notificationOccurred?.('success'),
  };

  // Optional: set your bot/app slug (e.g. 'my_life_countdown_bot/countdown') for deep links
  const TELEGRAM_APP_PATH = 'my_life_count_bot/live_life';

  // State
  let ownSettings = { ...DEFAULT_SETTINGS };
  let settings = { ...DEFAULT_SETTINGS };
  let isViewingShared = false;
  let countdownMode = 'remaining'; // 'remaining' | 'lived'
  let viewYear = new Date().getFullYear();
  let viewMonth = new Date().getMonth();
  let selectedDateStr = toISODate(new Date());
  let selectedYearIndex = null;
  let selectedWeekIndex = null;

  // DOM helpers
  const $ = (id) => document.getElementById(id);

  // Date utilities (pure local/UTC calendar helpers to avoid DST off-by-one)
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
    return `${MONTHS_SHORT[d.getMonth()]} ${d.getDate()}, ${d.getFullYear()}`;
  }

  function formatNum(n) {
    return n.toLocaleString('en-US');
  }

  function getEndDate(cfg) {
    const b = parseISODate(cfg.birthDate);
    const extraYear = cfg.endRule === 'year_end' ? 1 : 0;
    return new Date(b.getFullYear() + Number(cfg.targetAge) + extraYear, b.getMonth(), b.getDate(), 0, 0, 0, 0);
  }

  // Exact calendar breakdown between two Date objects (start <= end)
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

  // Parse shared parameters from Telegram startapp or URL query (?startapp=1985-08-07_90_b)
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

  // Persistence: Telegram CloudStorage with localStorage fallback (private per user)
  function loadSettings(cb) {
    try {
      const local = localStorage.getItem(STORAGE_KEY);
      if (local) ownSettings = { ...DEFAULT_SETTINGS, ...JSON.parse(local) };
    } catch (_) { }

    const applyInitial = () => {
      const shared = parseSharedParams();
      if (shared) {
        isViewingShared = true;
        settings = shared;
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
          } catch (_) { }
        }
        applyInitial();
      });
    } else {
      applyInitial();
    }
  }

  function saveSettings(newSettings) {
    ownSettings = { ...newSettings };
    isViewingShared = false;
    settings = { ...ownSettings };
    const raw = JSON.stringify(ownSettings);
    try {
      localStorage.setItem(STORAGE_KEY, raw);
    } catch (_) { }
    if (tg?.CloudStorage?.setItem) {
      try {
        tg.CloudStorage.setItem(STORAGE_KEY, raw);
      } catch (_) { }
    }
  }

  // Ticker & Hero Stats
  function updateTicker() {
    const now = new Date();
    const birth = parseISODate(settings.birthDate);
    const end = getEndDate(settings);

    const totalMs = Math.max(1, end.getTime() - birth.getTime());
    const elapsedMs = Math.max(0, Math.min(totalMs, now.getTime() - birth.getTime()));
    const remainMs = Math.max(0, end.getTime() - now.getTime());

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
      $('countdownModeLabel').innerHTML = `TIME REMAINING UNTIL <strong>${formatDate(end).toUpperCase()}</strong>`;
      $('toggleModeBtn').textContent = 'Remaining';
      const w = Math.floor(totalDaysLeft / 7);
      const d = totalDaysLeft % 7;
      $('statDays').textContent = formatNum(totalDaysLeft);
      $('statDaysLabel').textContent = 'Days Left';
      $('statWeeks').textContent = `${formatNum(w)}w ${d}d`;
      $('statWeeksLabel').textContent = 'Weeks Left';
      $('statPercent').textContent = `${remainPct.toFixed(2)}%`;
      $('statPercentLabel').textContent = 'Remaining';
    } else {
      $('countdownModeLabel').innerHTML = `TIME LIVED SINCE <strong>${formatDate(birth).toUpperCase()}</strong>`;
      $('toggleModeBtn').textContent = 'Lived';
      const w = Math.floor(totalDaysLived / 7);
      const d = totalDaysLived % 7;
      $('statDays').textContent = formatNum(totalDaysLived);
      $('statDaysLabel').textContent = 'Days Lived';
      $('statWeeks').textContent = `${formatNum(w)}w ${d}d`;
      $('statWeeksLabel').textContent = 'Weeks Lived';
      $('statPercent').textContent = `${livedPct.toFixed(2)}%`;
      $('statPercentLabel').textContent = 'Lived';
    }

    $('progressFill').style.width = `${livedPct.toFixed(2)}%`;
    $('birthDateMeta').textContent = `Born ${formatDate(birth)}`;
    $('livedPctMeta').textContent = `${livedPct.toFixed(1)}% lived`;
  }

  // Monthly Calendar
  function populateCalendarSelectors() {
    const birth = parseISODate(settings.birthDate);
    const end = getEndDate(settings);

    const monthSel = $('calMonthSelect');
    monthSel.innerHTML = MONTHS_FULL.map((m, idx) => `<option value="${idx}">${m}</option>`).join('');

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
    // Monday-first offset (0=Mon .. 6=Sun)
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
    const birth = parseISODate(settings.birthDate);
    const end = getEndDate(settings);
    const daysFromBirth = diffDays(birth, d);
    const daysToEnd = diffDays(d, end);
    const ageYears = Math.floor(daysFromBirth / 365.2425);

    $('inspectorTitle').textContent = formatDate(d);
    if (daysFromBirth < 0) {
      $('inspectorSub').textContent = `${formatNum(Math.abs(daysFromBirth))} days before your birth.`;
    } else if (daysToEnd < 0) {
      $('inspectorSub').textContent = `${formatNum(Math.abs(daysToEnd))} days after your target end date.`;
    } else {
      const wLeft = Math.floor(daysToEnd / 7);
      const dRem = daysToEnd % 7;
      $('inspectorSub').textContent =
        `Day #${formatNum(daysFromBirth)} of life (Age ${ageYears}) • ${formatNum(daysToEnd)} days (${formatNum(wLeft)}w ${dRem}d) remaining.`;
    }
  }

  // Life Years Grid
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
  }

  function inspectYear(age, birth, now) {
    const yStart = new Date(birth.getFullYear() + age, birth.getMonth(), birth.getDate());
    const yEnd = new Date(birth.getFullYear() + age + 1, birth.getMonth(), birth.getDate());
    const status = now >= yEnd ? 'Lived' : now >= yStart ? 'Current Year' : 'Future Year';
    const daysToStart = diffDays(now, yStart);

    $('yearInspectorTitle').textContent = `Age ${age} (${yStart.getFullYear()}–${yEnd.getFullYear()}) • ${status}`;
    if (status === 'Future Year') {
      $('yearInspectorSub').textContent = `${formatDate(yStart)} → ${formatDate(yEnd)} • Starts in ${formatNum(daysToStart)} days.`;
    } else if (status === 'Current Year') {
      const leftInYear = diffDays(now, yEnd);
      $('yearInspectorSub').textContent = `${formatDate(yStart)} → ${formatDate(yEnd)} • ${leftInYear} days left in this year.`;
    } else {
      $('yearInspectorSub').textContent = `${formatDate(yStart)} → ${formatDate(yEnd)} • Completed.`;
    }
  }

  // Life Weeks Canvas
  let weeksLayout = null;

  function renderWeeksCanvas() {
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
    $('weeksTitle').textContent = `Each dot = 1 week (${formatNum(rows * cols)} weeks total)`;
  }

  function handleWeekTap(e) {
    if (!weeksLayout) return;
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
    const status = idx < weeksLayout.livedWeeks ? 'Lived' : idx === weeksLayout.livedWeeks ? 'Current Week' : 'Future Week';
    $('weekInspectorTitle').textContent = `Year ${r}, Week ${c + 1} (Week #${formatNum(idx + 1)}) • ${status}`;
    $('weekInspectorSub').textContent = `${formatDate(wStart)} – ${formatDate(wEnd)}`;
  }

  // Milestones
  function renderMilestones() {
    const birth = parseISODate(settings.birthDate);
    const end = getEndDate(settings);
    const now = new Date();
    const totalDays = diffDays(birth, end);

    const items = [];

    // Day-count milestones
    [10000, 15000, 20000, 25000, 30000].forEach((d) => {
      if (d < totalDays) {
        const dt = new Date(birth.getFullYear(), birth.getMonth(), birth.getDate() + d);
        items.push({ name: `${formatNum(d)} Days Lived`, date: dt });
      }
    });

    // Halfway mark
    const halfDate = new Date(birth.getFullYear(), birth.getMonth(), birth.getDate() + Math.floor(totalDays / 2));
    items.push({ name: '50% of Lifespan', date: halfDate });

    // Decade birthdays
    for (let age = 40; age <= Number(settings.targetAge); age += 10) {
      const dt = new Date(birth.getFullYear() + age, birth.getMonth(), birth.getDate());
      items.push({ name: `${age}th Birthday`, date: dt });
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
        <div class="milestone-delta">${passed ? `${formatNum(Math.abs(delta))}d ago` : `in ${formatNum(delta)}d`}</div>
      `;
      list.appendChild(el);
    });
  }

  // Telegram MainButton (Share Countdown with deep-link params)
  function setupTelegramMainButton() {
    if (!tg?.MainButton) return;
    tg.MainButton.setText('Share My Countdown');
    tg.MainButton.show();
    tg.MainButton.onClick(() => {
      haptic.tap();
      const now = new Date();
      const end = getEndDate(settings);
      const daysLeft = Math.max(0, diffDays(now, end));
      const weeksLeft = Math.floor(daysLeft / 7);
      const param = encodeShareParam(settings);
      const shareUrl = TELEGRAM_APP_PATH
        ? `https://t.me/${TELEGRAM_APP_PATH}?startapp=${param}`
        : `${window.location.origin}${window.location.pathname}?startapp=${param}`;
      const text = `⏳ I have ${formatNum(daysLeft)} days (${formatNum(weeksLeft)} weeks) left until ${formatDate(end)}. Check yours:`;
      tg.openTelegramLink(`https://t.me/share/url?url=${encodeURIComponent(shareUrl)}&text=${encodeURIComponent(text)}`);
    });
  }

  // Event wiring
  function bindEvents() {
    $('toggleModeBtn').addEventListener('click', () => {
      haptic.tap();
      countdownMode = countdownMode === 'remaining' ? 'lived' : 'remaining';
      updateTicker();
    });

    // Tabs
    document.querySelectorAll('.tab').forEach((tab) => {
      tab.addEventListener('click', () => {
        haptic.select();
        const target = tab.dataset.tab;
        document.querySelectorAll('.tab').forEach((t) => {
          t.classList.toggle('active', t === tab);
          t.setAttribute('aria-selected', t === tab ? 'true' : 'false');
        });
        document.querySelectorAll('.panel').forEach((p) => {
          p.classList.toggle('active', p.id === `panel-${target}`);
        });
        if (target === 'weeks') renderWeeksCanvas();
      });
    });

    // Calendar navigation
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

    // Weeks canvas tap
    $('weeksCanvas').addEventListener('click', handleWeekTap);
    window.addEventListener('resize', () => {
      if ($('panel-weeks').classList.contains('active')) renderWeeksCanvas();
    });

    // Exit shared preview banner
    $('exitSharedBtn').addEventListener('click', () => {
      haptic.tap();
      isViewingShared = false;
      settings = { ...ownSettings };
      refreshAll();
    });

    // Settings Modal
    const openModal = () => {
      haptic.tap();
      $('inputBirthDate').value = ownSettings.birthDate;
      $('inputTargetAge').value = ownSettings.targetAge;
      $('inputEndRule').value = ownSettings.endRule;
      $('settingsModal').classList.remove('hidden');
    };

    const closeModal = () => {
      $('settingsModal').classList.add('hidden');
    };

    $('openSettingsBtn').addEventListener('click', openModal);
    $('closeSettingsBtn').addEventListener('click', closeModal);
    $('settingsBackdrop').addEventListener('click', closeModal);

    $('resetSettingsBtn').addEventListener('click', () => {
      haptic.tap();
      saveSettings(DEFAULT_SETTINGS);
      closeModal();
      refreshAll();
    });

    $('settingsForm').addEventListener('submit', (e) => {
      e.preventDefault();
      haptic.success();
      saveSettings({
        birthDate: $('inputBirthDate').value || DEFAULT_SETTINGS.birthDate,
        targetAge: Math.max(1, Math.min(150, Number($('inputTargetAge').value) || 90)),
        endRule: $('inputEndRule').value || 'birthday',
      });
      closeModal();
      refreshAll();
    });
  }

  function updateSharedBanner() {
    const banner = $('sharedBanner');
    if (isViewingShared) {
      const b = parseISODate(settings.birthDate);
      $('sharedBannerText').textContent = `Viewing shared: ${formatDate(b)} • Age ${settings.targetAge}`;
      banner.classList.remove('hidden');
    } else {
      banner.classList.add('hidden');
    }
  }

  function refreshAll() {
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
    });
  }

  init();
})();
