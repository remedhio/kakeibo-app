import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { samplePlan } from './fixtures/sample';
import { housingLoans, simulateLifePlan, type LifePlan, type Risk } from './lifePlan';
import { compareLoanTypes, loanSummary } from './loanSummary';

/** 4,000万円の家を38歳で買い、3,600万円を借りる */
const plan = (change: Partial<LifePlan> = {}): LifePlan => ({
  ...samplePlan({ home: 'plan', down: 400, price: 4000, buyAt: 38 }),
  salary: 900,
  partnerSalary: 700,
  housingCreditCap: 14,
  inflationPercent: 0,
  ...change,
});
const summarize = (p: LifePlan) => loanSummary(p, simulateLifePlan(p))!;
/** 45歳で亡くなった次の年の、ローンの返済（年） */
const paymentAfter = (p: LifePlan, kind: 'selfDeath' | 'partnerDeath') => {
  const risk: Risk = { kind, age: 45 };
  return simulateLifePlan(p, { risk }).find((y) => y.age === 46)!.housing - p.homeUpkeep * 12;
};
const near = (actual: number, expected: number, tolerance = 0.01) =>
  assert.ok(Math.abs(actual - expected) <= tolerance, `${actual} と ${expected}`);

describe('housing loans', () => {
  it('splits a pair loan without changing the total when the terms are the same', () => {
    const [single, pair] = [plan(), plan({ loanType: 'pair', partnerLoanAmount: 1600 })];
    const loans = summarize(pair).loans;
    assert.deepEqual(loans.map((l) => [l.payer, l.amount]), [['self', 2000], ['partner', 1600]]);
    near(loans[0].monthlyPayment + loans[1].monthlyPayment, summarize(single).loans[0].monthlyPayment);
    // 3,600万円、35年、年1.5%の元利均等返済
    near(summarize(single).loans[0].monthlyPayment, 11.0226, 0.001);
  });

  it('uses the own term and rate of each pair loan', () => {
    const pair = plan({ loanType: 'pair', partnerLoanAmount: 1600, partnerLoanYears: 20, partnerLoanRatePercent: 0 });
    near(housingLoans(pair)[1].yearlyPayment, 80);
    const years = simulateLifePlan(pair);
    assert.ok(years.find((y) => y.age === 58)!.events.includes('配偶者の住宅ローンが終わる'));
    assert.ok(years.find((y) => y.age === 73)!.events.includes('自分の住宅ローンが終わる'));
  });

  it('gives the tax credit only to the people who borrow, with a cap for each', () => {
    const single = summarize(plan()).credit;
    const guarantee = summarize(plan({ loanType: 'jointGuarantee' })).credit;
    const debt = summarize(plan({ loanType: 'jointDebt', loanSelfSharePercent: 60 })).credit;
    near(single.self, 14 * 13);
    assert.deepEqual(guarantee, single);
    assert.equal(single.partner, 0);
    assert.ok(debt.partner > 0 && debt.self > debt.partner);
    assert.ok(debt.self + debt.partner > single.self);
  });

  it('never credits more than the tax of that person', () => {
    const { credit } = summarize(plan({ loanType: 'jointDebt', loanSelfSharePercent: 0, partnerSalary: 0 }));
    assert.deepEqual(credit, { self: 0, partner: 0 });
  });

  it('compares a payment with the income of the people who carry it', () => {
    const share = (change: Partial<LifePlan>) => summarize(plan(change)).loans.map((l) => l.incomeShare!);
    const [single] = share({});
    const [both] = share({ loanType: 'jointGuarantee' });
    assert.ok(both < single);
    assert.equal(summarize(plan({ salary: 0, partnerSalary: 0 })).loans[0].incomeShare, null);
  });

  it('clears the loan of the person who died, or all of it with a joint insurance', () => {
    const half = { partnerLoanAmount: 1800 };
    const full = paymentAfter(plan({ loanInsured: false }), 'selfDeath');
    assert.ok(full > 130);
    const expected: [Partial<LifePlan>, number, number][] = [
      [{ loanType: 'single' }, 0, full],
      [{ loanType: 'jointGuarantee' }, 0, full],
      [{ loanType: 'pair', ...half }, full / 2, full / 2],
      [{ loanType: 'pair', ...half, loanInsuredTogether: true }, 0, 0],
      [{ loanType: 'jointDebt' }, 0, full],
      [{ loanType: 'jointDebt', loanInsuredTogether: true }, 0, 0],
      [{ loanType: 'pair', ...half, loanInsured: false, loanInsuredTogether: true }, full, full],
    ];
    for (const [change, self, partner] of expected) {
      near(paymentAfter(plan(change), 'selfDeath'), self);
      near(paymentAfter(plan(change), 'partnerDeath'), partner);
    }
  });

  it('pays both current loans of a pair', () => {
    const own = plan({ home: 'own', loanType: 'pair', loanPayment: 5, loanYearsLeft: 10, partnerLoanPayment: 4, partnerLoanYearsLeft: 5 });
    const paid = simulateLifePlan(own).map((y) => y.housing - own.homeUpkeep * 12);
    near(paid[4], 108);
    near(paid[5], 60);
    near(paid[10], 0);
    assert.equal(loanSummary(own, simulateLifePlan(own)), null);
  });

  it('compares the four ways to borrow', () => {
    const rows = compareLoanTypes(plan({ partnerLoanAmount: 1800 }));
    assert.deepEqual(
      rows.map(({ type, left }) => [type, left.self, left.partner]),
      [['single', 0, 3600], ['pair', 1800, 1800], ['jointDebt', 0, 3600], ['jointGuarantee', 0, 3600]],
    );
  });

  it('has no summary without a loan', () => {
    assert.equal(loanSummary(plan({ downPayment: 5000 }), simulateLifePlan(plan({ downPayment: 5000 }))), null);
    assert.equal(loanSummary(plan({ home: 'rent' }), simulateLifePlan(plan({ home: 'rent' }))), null);
  });
});
