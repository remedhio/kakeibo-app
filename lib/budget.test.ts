import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { budgetFor, budgetStatus, monthlyAverage, type BudgetRow } from './budget';
import type { ParentTotal } from './summary';

const row = (start_month: string, variable_amount: number | null, special_amount: number | null): BudgetRow => ({
  start_month, variable_amount, special_amount,
});
const group = (name: string, total: number): ParentTotal => ({ id: name, name, type: 'expense', total, children: [] });
const december = new Date(2026, 11, 1);

describe('budgetFor', () => {
  const rows = [row('2026-12-01', 80000, null), row('2026-10-01', 70000, 20000)];

  it('uses the latest budget that started by that month', () => {
    assert.equal(budgetFor(rows, new Date(2026, 8, 30)), null);
    assert.equal(budgetFor(rows, new Date(2026, 10, 15))?.variable_amount, 70000);
    assert.equal(budgetFor(rows, december)?.variable_amount, 80000);
    assert.equal(budgetFor([...rows].reverse(), new Date(2027, 5, 1))?.variable_amount, 80000);
  });

  it('has no budget after it was cleared, without changing earlier months', () => {
    const cleared = [row('2027-01-01', null, null), ...rows];
    assert.equal(budgetFor(cleared, new Date(2027, 1, 1)), null);
    assert.equal(budgetFor(cleared, december)?.variable_amount, 80000);
  });
});

describe('budgetStatus', () => {
  const groups = [group('固定費', 100460), group('変動費', 46340), group('投資', 30000)];

  it('counts only the budgeted categories, and spreads the rest over the days left', () => {
    const s = budgetStatus(row('2026-12-01', 80000, 20000), groups, december, '2026-12-20');
    assert.equal(s.timing, 'current');
    assert.deepEqual([s.total, s.spent, s.left, s.daysLeft, s.perDay], [100000, 46340, 53660, 12, 4400]);
    assert.equal(s.ahead, 64516 - 46340);
    assert.deepEqual(s.items.map((i) => [i.name, i.left]), [['変動費', 33660], ['特別費', 20000]]);
  });

  it('leaves out a blank item', () => {
    const s = budgetStatus(row('2026-12-01', null, 20000), groups, december, '2026-12-20');
    assert.deepEqual([s.total, s.spent, s.items.length], [20000, 0, 1]);
  });

  it('has nothing left per day once it is over', () => {
    const s = budgetStatus(row('2026-12-01', 40000, null), groups, december, '2026-12-31');
    assert.deepEqual([s.left, s.perDay, s.daysLeft, s.elapsed], [-6340, 0, 1, 1]);
  });

  it('tells past and future months apart, across a year', () => {
    const budget = row('2026-12-01', 80000, null);
    assert.equal(budgetStatus(budget, groups, december, '2027-01-01').timing, 'past');
    assert.equal(budgetStatus(budget, groups, new Date(2027, 0, 1), '2026-12-31').timing, 'future');
  });
});

describe('monthlyAverage', () => {
  it('is zero without any records', () => {
    assert.equal(monthlyAverage([], '変動費', 0), 0);
    assert.equal(monthlyAverage([group('変動費', 100000)], '変動費', 3), 33333);
  });
});
