import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { monthlyForGoal, monthsUntilEmpty, simulateInvestment, timesIn100 } from './investment';

const man = (yen: number) => Math.round(yen / 10000);

// design/Invest.dc.html の見本の条件
const SAMPLE = { start: 1_200_000, monthly: 30_000, years: 20, annualReturn: 3, volatility: 10 };

describe('simulateInvestment', () => {
  it('matches the design after 20 years', () => {
    const r = simulateInvestment(SAMPLE);
    assert.deepEqual([man(r.middle[20]), man(r.paidIn[20])], [1197, 840]);
    // 乱数の種や使い方を変えると、ここが変わる。値は見本の計算から書き出した
    assert.deepEqual([man(r.low[20]), man(r.high[20])], [860, 1803]);
    assert.equal(timesIn100(r.finals, (v) => v < r.paidIn[20]), 10);
  });

  it('gives the same numbers every time', () => {
    assert.deepEqual(simulateInvestment(SAMPLE), simulateInvestment(SAMPLE));
  });

  it('never goes below zero while drawing down', () => {
    const r = simulateInvestment({ start: 1_000_000, monthly: -80_000, years: 30, annualReturn: 3, volatility: 18 });
    assert.ok([...r.low, ...r.middle, ...r.high].every((v) => v >= 0));
    assert.equal(r.middle[30], 0);
  });

  it('stays finite for empty and very large inputs', () => {
    const large = { start: 9_999_999_999, monthly: 9_999_999_999, years: 30, annualReturn: 10, volatility: 18 };
    for (const plan of [{ start: 0, monthly: 0, years: 0, annualReturn: 0, volatility: 0 }, large]) {
      const r = simulateInvestment(plan);
      assert.ok([...r.low, ...r.middle, ...r.high, ...r.finals].every(Number.isFinite));
    }
  });
});

describe('monthlyForGoal', () => {
  it('reaches the goal, and is zero when already enough', () => {
    const monthly = monthlyForGoal(20_000_000, 1_200_000, 20, 3);
    const end = (m: number) => simulateInvestment({ ...SAMPLE, monthly: m }).middle[20];
    assert.ok(end(monthly) >= 20_000_000 && end(monthly - 1_000) < 20_000_000);
    assert.equal(monthlyForGoal(1_000_000, 1_200_000, 20, 3), 0);
  });
});

describe('monthsUntilEmpty', () => {
  it('counts the months, up to 30 years', () => {
    assert.equal(monthsUntilEmpty(1_000_000, 100_000, 0), 9);
    assert.equal(monthsUntilEmpty(20_000_000, 0, 3), 360);
    assert.equal(monthsUntilEmpty(0, 80_000, 3), 0);
  });
});
