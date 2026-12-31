import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { axisTicks, formatAxis, trendEndMonth, trendMonths, trendParams } from './trend';

const today = new Date(2026, 11, 31);

describe('trendMonths', () => {
  it('lists 12 months up to the given month, across years', () => {
    const months = trendMonths('2026-03');
    assert.equal(months.length, 12);
    assert.deepEqual([months[0], months[11]], ['2025-04', '2026-03']);
  });
});

describe('trendEndMonth', () => {
  it('ends at this month when the selected month fits, otherwise at the selected month', () => {
    const end = (y: number, m: number) => trendEndMonth(new Date(y, m - 1, 1), today).getTime();
    assert.equal(end(2026, 1), new Date(2026, 11, 1).getTime());
    assert.equal(end(2025, 12), new Date(2025, 11, 1).getTime());
    assert.equal(end(2027, 2), new Date(2027, 1, 1).getTime());
  });

  it('always contains the selected month', () => {
    for (const month of [new Date(2024, 4, 1), new Date(2026, 5, 1), new Date(2027, 8, 1)]) {
      const params = trendParams('food', month, today);
      assert.ok(trendMonths(params.end).includes(params.month));
    }
  });
});

describe('axisTicks', () => {
  it('starts at zero, covers the maximum and uses round steps', () => {
    assert.deepEqual(axisTicks(47380), [0, 20000, 40000, 60000]);
    assert.deepEqual(axisTicks(600), [0, 200, 400, 600]);
    assert.deepEqual(axisTicks(0), [0]);
  });

  it('formats large amounts in units of 10,000 yen', () => {
    assert.deepEqual([0, 5000, 20000, 1500000].map(formatAxis), ['0', '5,000', '2万', '150万']);
  });
});
