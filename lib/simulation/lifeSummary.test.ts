import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { SAMPLE_RULES, samplePlan } from './fixtures/sample';
import { simulateLifePlan } from './lifePlan';
import { birthSummary, currentTax } from './lifeSummary';

const one = (value: number) => Math.round(value * 10) / 10;

// 期待する値は、デザイン（LifePC）の「手取り」に出る数字
describe('currentTax', () => {
  it('matches the design', () => {
    const tax = currentTax(samplePlan({ ideco: 2 }));
    assert.deepEqual([tax.net, tax.social, tax.income, tax.resident, tax.taxable].map(one), [435.3, 80.9, 9.2, 24.5, 180.8]);
    assert.equal(Math.round(tax.moreNet), 37);
    assert.equal(tax.furusato, 5.8);
    assert.equal(one(tax.idecoSaving), 4.1);
  });
});

describe('birthSummary', () => {
  it('matches the design', () => {
    const plan = samplePlan({ ideco: 2 });
    const summary = birthSummary(plan, simulateLifePlan(plan, { rules: SAMPLE_RULES }))!;
    assert.deepEqual([summary.year.age, summary.year.year], [33, 2028]);
    assert.deepEqual(
      summary.people.map((p) => [p.who, p.leaveMonths, Math.round(p.maternity), Math.round(p.childcare)]),
      [['self', 1, 0, 31], ['partner', 10, 69, 195]],
    );
    assert.deepEqual(summary.household.map((v) => Math.round(v!)), [738, 682, 688, 668]);
  });

  it('is empty without a planned birth, and has no year before this one', () => {
    const none = samplePlan({ kids: 0 });
    assert.equal(birthSummary(none, simulateLifePlan(none)), null);
    const now = samplePlan({ kid1: 0 });
    assert.equal(birthSummary(now, simulateLifePlan(now))!.household[0], null);
  });
});
