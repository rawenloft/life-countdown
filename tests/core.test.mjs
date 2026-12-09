import test from 'node:test';
import assert from 'node:assert/strict';
import {
  parseISODate,
  toISODate,
  diffDays,
  getEndDate,
  calendarDiff,
  countSeasonalMilestones,
  parseSharedParamString,
  encodeShareParam,
  splitUtf8Chunks,
  utf8ByteLength,
} from '../src/core.js';
import { encryptPrivatePayload, decryptPrivatePayload } from '../src/crypto.js';

test('parseISODate and toISODate round-trip', () => {
  const d = parseISODate('1990-05-15');
  assert.equal(d.getFullYear(), 1990);
  assert.equal(d.getMonth(), 4);
  assert.equal(d.getDate(), 15);
  assert.equal(toISODate(d), '1990-05-15');
});

test('diffDays computes exact UTC day difference', () => {
  assert.equal(diffDays(parseISODate('2026-01-01'), parseISODate('2026-01-11')), 10);
  assert.equal(diffDays(parseISODate('2026-01-11'), parseISODate('2026-01-01')), -10);
});

test('getEndDate respects birthday and year_end rules', () => {
  const bday = getEndDate({ birthDate: '1985-08-07', targetAge: 90, endRule: 'birthday' });
  assert.equal(toISODate(bday), '2075-08-07');

  const yearEnd = getEndDate({ birthDate: '1985-08-07', targetAge: 90, endRule: 'year_end' });
  assert.equal(toISODate(yearEnd), '2076-08-07');
});

test('calendarDiff computes multi-unit breakdown and handles end <= start', () => {
  const diff = calendarDiff(new Date(2026, 0, 15, 10, 30, 0), new Date(2027, 2, 20, 12, 45, 30));
  assert.deepEqual(diff, { years: 1, months: 2, days: 5, hours: 2, minutes: 15, seconds: 30 });

  assert.deepEqual(calendarDiff(new Date(2027, 0, 1), new Date(2026, 0, 1)), {
    years: 0,
    months: 0,
    days: 0,
    hours: 0,
    minutes: 0,
    seconds: 0,
  });
});

test('countSeasonalMilestones counts summers and New Years', () => {
  const res = countSeasonalMilestones(new Date(2026, 0, 1), new Date(2028, 0, 1));
  assert.equal(res.summers, 2);
  assert.equal(res.newYears, 2);
});

test('parseSharedParamString and encodeShareParam', () => {
  const encoded = encodeShareParam({ birthDate: '1992-11-03', targetAge: 85, endRule: 'year_end' });
  assert.equal(encoded, '1992-11-03_85_y');
  assert.deepEqual(parseSharedParamString(encoded), {
    birthDate: '1992-11-03',
    targetAge: 85,
    endRule: 'year_end',
  });
  assert.equal(parseSharedParamString('invalid_param'), null);
  assert.equal(parseSharedParamString('1990-01-01_999_b')?.targetAge, 150);
});

test('splitUtf8Chunks preserves multi-byte Ukrainian text and emojis within byte limit', () => {
  const sample = '🎯 Подорож до Карпат та святкування Дня народження! '.repeat(120);
  const chunks = splitUtf8Chunks(sample, 1000);
  assert.ok(chunks.length > 1);
  for (const ch of chunks) {
    assert.ok(utf8ByteLength(ch) <= 1000);
  }
  assert.equal(chunks.join(''), sample);
});

test('encryptPrivatePayload and decryptPrivatePayload round-trip and reject wrong PIN', async () => {
  const payload = { name: 'Олена', birthDate: '1995-03-10', targetAge: 90, endRule: 'birthday' };
  const code = await encryptPrivatePayload(payload, '2026');
  assert.ok(code.startsWith('ML1-'));

  const decoded = await decryptPrivatePayload(code, '2026');
  assert.deepEqual(decoded, payload);

  await assert.rejects(() => decryptPrivatePayload(code, 'wrong-pin'));
});
