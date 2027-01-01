import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { SAMPLE_RULES, cases } from './fixtures/sample';
import { calculateTax, furusatoLimit, insuranceDeduction, pensionableSalary, retirementTax, salaryDeduction } from './tax';

const near = (actual: number, expected: number, label: string) =>
  assert.ok(Math.abs(actual - expected) <= 0.01, `${label}: ${actual} と ${expected}`);

describe('calculateTax', () => {
  for (const { in: input, out } of cases.tax) {
    it(`matches the design for a salary of ${input.pay} at age ${input.age}`, () => {
      const result = calculateTax({ salary: input.pay, age: input.age, year: input.year }, SAMPLE_RULES);
      near(result.net, out.net, '手取り');
      near(result.social, out.social, '社会保険');
      near(result.income, out.income, '所得税');
      near(result.resident, out.resident, '住民税');
    });
  }

  it('returns zeros without income', () => {
    const result = calculateTax({ age: 32, year: 2027 });
    assert.deepEqual([result.net, result.income, result.resident, result.rate], [0, 0, 0, 0]);
  });

  it('applies the housing credit to income tax first, then to resident tax up to 9.75', () => {
    const base = { salary: 550, age: 32, year: 2027 };
    const before = calculateTax(base);
    const after = calculateTax({ ...base, housingCredit: 30 });
    assert.equal(after.income, 0);
    near(before.resident - after.resident, 9.75, '住民税から引く額');
  });
});

describe('scheduled changes', () => {
  it('raises the pension cap from September 2027, 2028 and 2029', () => {
    const capped = (year: number) => pensionableSalary(5000, year);
    assert.deepEqual([2026, 2027, 2028, 2029, 2030].map(capped), [
      65 * 12,
      65 * 8 + 68 * 4,
      68 * 8 + 71 * 4,
      71 * 8 + 75 * 4,
      75 * 12,
    ]);
  });

  it('does not affect salaries under the current cap', () => {
    const input = { salary: 780, age: 32, year: 2030 };
    assert.deepEqual(calculateTax(input), calculateTax(input, SAMPLE_RULES));
  });

  it('lowers the minimum salary deduction from 2028', () => {
    assert.deepEqual([salaryDeduction(150, 2027), salaryDeduction(150, 2028)], [74, 69]);
  });
});

describe('insuranceDeduction', () => {
  it('matches the design', () => {
    for (const c of cases.insurance) {
      const result = insuranceDeduction(c.life, c.med, c.kidsUnder23, c.year);
      near(result.income, c.incomeTax, '所得税');
      near(result.resident, c.residentTax, '住民税');
    }
  });
});

describe('retirementTax', () => {
  it('matches the design', () => {
    for (const c of cases.retirement) near(retirementTax(c.amount, c.years), c.tax, `退職金${c.amount}`);
  });
});

describe('furusatoLimit', () => {
  it('is zero without resident tax and grows with it', () => {
    assert.equal(furusatoLimit({ residentLevy: 0, rate: 0 }), 0);
    // 27万円 × 20% ÷ (90% − 10% × 1.021) + 2,000円
    assert.equal(furusatoLimit({ residentLevy: 27, rate: 0.1 }), 6.9);
  });
});
