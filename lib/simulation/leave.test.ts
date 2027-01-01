import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { cases } from './fixtures/sample';
import { leaveInYear } from './leave';

// 正解例は条件が名前に書いてあるので、ここで入力に直す
const INPUTS = [
  { monthlyPay: 30, leaveMonths: 10, givesBirth: true, bothTakeLeave: true },
  { monthlyPay: 80, leaveMonths: 12, givesBirth: true, bothTakeLeave: false },
  { monthlyPay: 39, leaveMonths: 1, givesBirth: false, bothTakeLeave: true },
];

describe('leaveInYear', () => {
  cases.leave.forEach((c, i) => {
    it(`matches the design: ${c.name}`, () => {
      c.years.forEach((expected, year) => {
        const result = leaveInYear(INPUTS[i], year);
        const pairs = [
          [result.off * 12, expected.monthsOff],
          [result.maternity, expected.maternity],
          [result.childcare, expected.childcare],
        ];
        for (const [a, b] of pairs) assert.ok(Math.abs(a - b) <= 0.01, `${year}年目: ${a} と ${b}`);
      });
    });
  });

  it('pays nothing without leave', () => {
    const none = leaveInYear({ monthlyPay: 30, leaveMonths: 0, givesBirth: false, bothTakeLeave: true }, 0);
    assert.deepEqual(none, { off: 0, maternity: 0, childcare: 0 });
  });
});
