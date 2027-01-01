import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { SAMPLE_RULES, cases, samplePlan, toRisk, type SampleInput } from './fixtures/sample';
import { extraBenefitNeeded, firstShortage, livingCostMargin, simulateLifePlan, type LifePlan } from './lifePlan';

const rules = SAMPLE_RULES;

describe('simulateLifePlan', () => {
  for (const scenario of cases.scenarios) {
    it(`matches the design: ${scenario.name}`, () => {
      const plan = samplePlan(scenario.change as Partial<SampleInput>);
      const risk = 'risk' in scenario && scenario.risk ? toRisk(scenario.risk) : undefined;
      const years = simulateLifePlan(plan, { risk, rules });
      assert.equal(firstShortage(years)?.age ?? null, scenario.shortAge);

      for (const row of scenario.rows) {
        const y = years.find((v) => v.age === row.age);
        assert.ok(y);
        const pairs = {
          収入: [y.income, row.inMoney],
          支出: [y.expense, row.out],
          預金: [y.deposit, row.cash],
          現金: [y.cash, row.hand],
          投資: [y.investment, row.invest],
          合計: [y.total, row.total],
        };
        for (const [label, [actual, expected]] of Object.entries(pairs)) {
          assert.ok(Math.abs(actual - expected) <= 0.01, `${row.age}歳の${label}: ${actual} と ${expected}`);
        }
      }
    });
  }

  it('raises the survivor pension for children from April 2028', () => {
    const plan = samplePlan();
    // 46歳は2041年で、子どもは1人
    const at46 = (r?: typeof rules) =>
      simulateLifePlan(plan, { risk: { kind: 'selfDeath', age: 45 }, rules: r }).find((y) => y.age === 46)!;
    const raised = at46().survivorPension - at46(rules).survivorPension;
    assert.ok(Math.abs(raised - (28.17 - 24.38) * 0.9) < 1e-9);
  });

  it('gives a larger pension, for higher contributions, above the old salary cap', () => {
    const plan = samplePlan({ pay: 1500 });
    const [now, before] = [simulateLifePlan(plan), simulateLifePlan(plan, { rules })];
    const pension = (years: typeof now) => years.find((y) => y.age === 65)!.grossPension;
    assert.ok(pension(now) > pension(before));
    assert.ok(now[5].wages < before[5].wages);
  });

  it('stays finite for zeros and very large inputs', () => {
    const fill = (value: number): LifePlan => {
      const plan: Record<string, unknown> = { ...samplePlan({ home: 'plan', spouse: 'y', kids: 3 }) };
      const keep = /age$|percent$|years|months|childages/i;
      for (const [key, v] of Object.entries(plan)) if (typeof v === 'number' && !keep.test(key)) plan[key] = value;
      return plan as LifePlan;
    };
    const plans = [fill(0), { ...fill(0), loanYears: 0, loanRatePercent: 0 }, fill(99999), samplePlan({ age: 100 })];
    for (const plan of plans) {
      for (const kind of [undefined, 'selfDeath', 'partnerDeath'] as const) {
        const years = simulateLifePlan(plan, { risk: kind && { kind, age: plan.age } });
        assert.ok(years.length > 0);
        for (const y of years) {
          for (const v of Object.values(y)) if (typeof v === 'number') assert.ok(Number.isFinite(v));
        }
      }
    }
  });
});

describe('livingCostMargin', () => {
  it('finds the largest living cost that lasts', () => {
    for (const plan of [samplePlan(), samplePlan({ live: 40 })]) {
      const margin = livingCostMargin(plan);
      assert.ok(margin !== null);
      const lasts = (extra: number) => !firstShortage(simulateLifePlan(plan, { extraLivingCost: extra }));
      assert.ok(lasts(margin) && !lasts(margin + 0.2));
    }
    assert.ok(livingCostMargin(samplePlan({ live: 40 }))! < 0);
  });

  it('returns null when cutting the living cost is not enough', () => {
    assert.equal(livingCostMargin(samplePlan({ pay: 0, pay2: 0, rent: 30, live: 1 })), null);
  });
});

describe('extraBenefitNeeded', () => {
  it('is zero when the money lasts, and covers the shortage otherwise', () => {
    const risk = { kind: 'selfDeath', age: 45 } as const;
    assert.equal(extraBenefitNeeded(samplePlan(), risk), 0);

    const plan = samplePlan({ live: 30 });
    const needed = extraBenefitNeeded(plan, risk);
    assert.ok(needed && needed > 0);
    const years = (extraBenefit: number) => simulateLifePlan(plan, { risk: { ...risk, extraBenefit } });
    const { priceLevel } = years(0).find((y) => y.age === 45)!;
    assert.equal(firstShortage(years(needed / priceLevel)), undefined);
    assert.ok(firstShortage(years((needed - 30) / priceLevel)));
  });
});
