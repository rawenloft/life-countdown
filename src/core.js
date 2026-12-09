export const MS_PER_DAY = 86400000;
export const CLOUD_CHUNK_BYTES = 3500;

const utf8Encoder = typeof TextEncoder !== 'undefined' ? new TextEncoder() : null;

export function parseISODate(str) {
  const [y, m, d] = str.split('-').map(Number);
  return new Date(y, m - 1, d, 0, 0, 0, 0);
}

export function toISODate(d) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function utcDayNumber(d) {
  return Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / MS_PER_DAY);
}

export function diffDays(a, b) {
  return utcDayNumber(b) - utcDayNumber(a);
}

export function getEndDate(cfg) {
  const b = parseISODate(cfg.birthDate);
  const extraYear = cfg.endRule === 'year_end' ? 1 : 0;
  return new Date(b.getFullYear() + Number(cfg.targetAge) + extraYear, b.getMonth(), b.getDate(), 0, 0, 0, 0);
}

export function countSeasonalMilestones(start, end) {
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

export function getCelebrationStats(origDateStr, now, endDate) {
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

export function calendarDiff(start, end) {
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

export function parseSharedParamString(raw = '') {
  const match = String(raw).match(/^(\d{4}-\d{2}-\d{2})_(\d{1,3})_([by])$/);
  if (!match) return null;
  const [, birthDate, ageStr, ruleChar] = match;
  const targetAge = Math.max(1, Math.min(150, Number(ageStr)));
  return {
    birthDate,
    targetAge,
    endRule: ruleChar === 'y' ? 'year_end' : 'birthday',
  };
}

export function encodeShareParam(cfg) {
  const r = cfg.endRule === 'year_end' ? 'y' : 'b';
  return `${cfg.birthDate}_${cfg.targetAge}_${r}`;
}

export function utf8ByteLength(str) {
  return utf8Encoder ? utf8Encoder.encode(str).length : str.length * 2;
}

export function splitUtf8Chunks(str, maxBytes = CLOUD_CHUNK_BYTES) {
  const chunks = [];
  let current = '';
  let currentBytes = 0;
  for (const ch of str) {
    const chBytes = utf8ByteLength(ch);
    if (currentBytes + chBytes > maxBytes && current) {
      chunks.push(current);
      current = ch;
      currentBytes = chBytes;
    } else {
      current += ch;
      currentBytes += chBytes;
    }
  }
  if (current) chunks.push(current);
  return chunks;
}
