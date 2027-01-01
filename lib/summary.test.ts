import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type { EntryRow, EntryType } from './api/types';
import { categoryResolver, groupByParent, moneyKind, moneyTotals, netAmount, sumAmounts } from './summary';

const category = (id: string, name: string, parent_id: string | null, order = 0, type: EntryType = 'expense') => ({
  id, name, parent_id, order, type,
});
const categories = [
  category('var', '変動費', null, 1),
  category('fix', '固定費', null, 0),
  category('sal', '給料', null, 0, 'income'),
  category('cafe', 'カフェ', 'var', 1),
  category('food', '食費', 'var', 0),
  category('rent', '家賃', 'fix'),
  category('pay', '給与', 'sal', 0, 'income'),
];
const entry = (category_id: string | null, amount: number, happened_on = '2026-12-01', type: EntryType = 'expense', name?: string) =>
  ({ id: `${category_id}${amount}`, category_id, amount, happened_on, type, categories: name ? { name } : null }) as EntryRow;

const entries = [
  entry(null, 700),
  entry('cafe', 600, '2026-12-03'),
  entry('food', 1000, '2026-12-02'),
  entry('food', 500, '2026-12-09'),
  entry('rent', 90000),
  entry('pay', 300000, '2026-12-25', 'income'),
];

describe('groupByParent', () => {
  it('orders parents and children, and puts uncategorized entries last', () => {
    const groups = groupByParent(entries, categories, 'expense');
    assert.deepEqual(groups.map((g) => [g.name, g.total]), [['固定費', 90000], ['変動費', 2100], ['未分類', 700]]);
    assert.deepEqual(groups[1].children, [
      { id: 'food', name: '食費', total: 1500, count: 2, lastDate: '2026-12-09' },
      { id: 'cafe', name: 'カフェ', total: 600, count: 1, lastDate: '2026-12-03' },
    ]);
    assert.equal(groups[2].id, null);
  });

  it('always adds up to the total of the type', () => {
    for (const type of ['expense', 'income'] as const) {
      const total = groupByParent(entries, categories, type).reduce((sum, g) => sum + g.total, 0);
      assert.equal(total, sumAmounts(entries, type));
    }
  });

  it('merges a hidden duplicate category by name, and leaves out uncategorized when there is none', () => {
    const groups = groupByParent([entry('food', 100), entry('dup', 50, '2026-12-01', 'expense', '食費')], categories, 'expense');
    assert.deepEqual(groups.map((g) => [g.name, g.children.length, g.total]), [['変動費', 1, 150]]);
  });
});

describe('netAmount', () => {
  it('subtracts expenses from income', () => {
    assert.equal(netAmount(entries), 300000 - 92800);
  });
});

describe('moneyTotals', () => {
  const withInvestment = [
    ...categories,
    category('inv', '投資', null, 3),
    category('nisa', 'つみたて投資', 'inv'),
  ];
  const resolve = categoryResolver(withInvestment);
  const rows = [...entries, entry('nisa', 30000)];

  it('separates investment from spending, and keeps uncategorized entries as spending', () => {
    assert.deepEqual(moneyTotals(rows, resolve), {
      income: 300000,
      spending: 92800,
      investment: 30000,
      rest: 300000 - 92800 - 30000,
    });
    assert.equal(moneyKind(entry(null, 1), resolve), 'spending');
  });

  it('leaves the same amount as before the split', () => {
    assert.equal(moneyTotals(rows, resolve).rest, netAmount(rows));
  });
});
