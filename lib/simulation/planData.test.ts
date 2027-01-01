import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { EMPTY_PLAN, MAX_YEN, NewerPlanError, isSameData, readPlanData } from './planData';

describe('readPlanData', () => {
  it('starts without amounts for the current assets', () => {
    const { deposit, cash, investment, monthlySaving, monthlyInvestment } = EMPTY_PLAN.shared;
    assert.deepEqual([deposit, cash, investment, monthlySaving, monthlyInvestment], [null, null, null, null, null]);
  });

  it('keeps valid values and resets only the broken ones', () => {
    const plan = readPlanData({
      version: 1,
      shared: { deposit: 500, cash: 'abc', investment: NaN, monthlySaving: -3000, returnPercent: 99 },
      household: 'broken',
      investing: { years: 0, volatility: 7 },
    });
    assert.deepEqual(plan.shared, {
      deposit: 500,
      cash: null,
      investment: null,
      monthlySaving: -3000,
      monthlyInvestment: null,
      returnPercent: 10,
    });
    assert.deepEqual(plan.household, EMPTY_PLAN.household);
    assert.deepEqual([plan.investing.years, plan.investing.volatility], [1, 10]);
    assert.equal(readPlanData({ shared: { cash: 1e30 } }).shared.cash, MAX_YEN);
  });

  it('survives a round trip, and keeps parts it does not know', () => {
    const stored = { ...EMPTY_PLAN, later: { x: 1 } };
    const plan = readPlanData(JSON.parse(JSON.stringify(stored)));
    assert.ok(isSameData(plan, stored));
  });

  it('refuses data saved by a newer version', () => {
    assert.throws(() => readPlanData({ version: 2 }), NewerPlanError);
  });
});

describe('isSameData', () => {
  it('ignores the order of keys but not of lists', () => {
    assert.ok(isSameData({ a: 1, b: { c: [1, 2] } }, { b: { c: [1, 2] }, a: 1 }));
    assert.ok(!isSameData([1, 2], [2, 1]));
    assert.ok(!isSameData({ a: null }, { a: undefined }));
    assert.ok(!isSameData({ a: null }, {}));
  });
});
