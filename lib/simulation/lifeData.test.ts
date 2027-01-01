import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { samplePlan } from './fixtures/sample';
import { EVENT_PRESETS, blankItems, newEvent, requiredItems, toLifePlan, type LifeConditions } from './lifeData';
import { simulateLifePlan } from './lifePlan';
import { currentTax } from './lifeSummary';
import { EMPTY_PLAN, readPlanData } from './planData';

const shared = { deposit: 1_700_000, cash: 100_000, investment: 1_200_000, returnPercent: 3 };
const life = (change: Partial<LifeConditions>): LifeConditions => ({ ...EMPTY_PLAN.life, ...change });
/** lifeplan-cases.json の見本と同じ条件 */
const sample = life({
  age: 32, partner: 'married', partnerAge: 31, partnerSalary: 380, children: 1, shortTimeBy: 'partner',
  salary: 550, bonus: 80, retirementBenefit: 800, livingCost: 12.3, rent: 9.2,
  lifePremium: 0.5, medicalPremium: 0.3, selfDeathBenefit: 1000,
  events: [{ ...newEvent(EVENT_PRESETS[2], 'car', EMPTY_PLAN.life), age: 36 }],
});

describe('life conditions', () => {
  it('start without an age, a salary or any personal amount', () => {
    const { age, salary, partnerAge, livingCost, rent, selfDeathBenefit, events } = EMPTY_PLAN.life;
    assert.deepEqual([age, salary, partnerAge, livingCost, rent, selfDeathBenefit], Array(6).fill(null));
    assert.deepEqual(events, []);
    assert.deepEqual(requiredItems(EMPTY_PLAN.life), ['自分の年齢', '年収']);
    assert.equal(toLifePlan(EMPTY_PLAN.life, shared, 0), null);
  });

  it('need the age of a partner', () => {
    assert.deepEqual(requiredItems(life({ age: 40, salary: 0, partner: 'married' })), ['配偶者の年齢']);
    assert.equal(toLifePlan(life({ age: 40, salary: 0, partner: 'planned' }), shared, 0), null);
  });

  it('turn into the sample plan of the design', () => {
    const plan = toLifePlan(sample, shared, 30_000)!;
    const expected = samplePlan();
    assert.deepEqual(plan, { ...expected, loanPayment: 0, loanYearsLeft: 0, pensionAmount: 0 });
  });

  it('keep plans in the future when the age changes, and never produce NaN', () => {
    const extremes = [
      life({ age: 80, salary: 0, partner: 'planned', partnerAge: 18, marriageAge: 20, home: 'planToBuy', buyAge: 20, children: 3 }),
      life({ age: 18, salary: 99_999, bonus: 99_999, livingCost: 99_999, children: 3, child1: 0, child2: 0, child3: 0 }),
      life({ age: 50, salary: 300, home: 'own', loanPayment: 99_999, loanYearsLeft: 40, pensionFrom: 'manual' }),
    ];
    for (const conditions of extremes) {
      const plan = toLifePlan(conditions, { ...shared, deposit: 9_999_999_999 }, 9_999_999_999)!;
      assert.ok(plan.buyAge >= plan.age && plan.marriageAge >= plan.age);
      for (const year of simulateLifePlan(plan)) assert.ok(Number.isFinite(year.total), `${plan.age} ${year.age}`);
      assert.ok(Object.values(currentTax(plan)).every((v) => typeof v === 'object' || Number.isFinite(v)));
    }
  });

  it('list the blank items that count as zero, only when they matter', () => {
    const blank = blankItems(life({ home: 'own' }), { ...shared, cash: null });
    assert.ok(blank.includes('ローンの返済') && blank.includes('今の現金') && blank.includes('今の生活費'));
    assert.ok(!blank.includes('家賃') && !blank.includes('配偶者の年収') && !blank.includes('今の預金'));
    assert.deepEqual(blankItems(sample, shared), ['配偶者の死亡保険金']);
  });
});

describe('saved events', () => {
  it('survive a round trip, and broken ones are dropped', () => {
    const saved = JSON.parse(JSON.stringify({ life: { ...sample, events: [...sample.events, 1, { id: 'x' }, null] } }));
    assert.deepEqual(readPlanData(saved).life, sample);
    assert.deepEqual(readPlanData({ life: { events: 'x', age: 3, children: 9 } }).life, life({ age: 18, children: 3 }));
  });
});
