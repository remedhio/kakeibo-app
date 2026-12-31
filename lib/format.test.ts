import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { formatCurrency, formatDay, formatDayAmount, formatSigned, generateMonthlyDates } from './format';

describe('amount formatting', () => {
  it('puts the sign before the yen mark', () => {
    assert.deepEqual([1200, 0, -4080].map(formatCurrency), ['¥1,200', '¥0', '-¥4,080']);
    assert.deepEqual([1200, 0, -4080].map(formatSigned), ['+¥1,200', '¥0', '-¥4,080']);
  });

  it('shortens calendar amounts only from 100,000 yen, and only when compact', () => {
    assert.equal(formatDayAmount(-130460, true), '13.0万');
    assert.equal(formatDayAmount(240000, true), '+24.0万');
    assert.equal(formatDayAmount(-99999, true), '99,999');
    assert.equal(formatDayAmount(-130460, false), '130,460');
  });
});

describe('formatDay', () => {
  it('adds the day of the week', () => {
    assert.equal(formatDay('2026-12-29'), '12月29日（火）');
  });
});

describe('generateMonthlyDates', () => {
  it('returns the first day of each month, inclusive, and nothing for a reversed period', () => {
    const dates = generateMonthlyDates(new Date(2026, 11, 31), new Date(2027, 10, 1));
    assert.equal(dates.length, 12);
    assert.deepEqual([dates[0], dates[11]], ['2026-12-01', '2027-11-01']);
    assert.deepEqual(generateMonthlyDates(new Date(2027, 0, 1), new Date(2026, 11, 1)), []);
  });
});
