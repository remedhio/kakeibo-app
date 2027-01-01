import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type { EntryRow } from '@/lib/api/types';
import { categoryResolver } from '@/lib/summary';
import { filterRows, groupByMonth, kindTotals, matchRows, recentNotes, searchRows, searchWords } from './search';

const categories = [
  { id: 'var', name: '変動費', type: 'expense' as const, parent_id: null, order: 0 },
  { id: 'inv', name: '投資', type: 'expense' as const, parent_id: null, order: 1 },
  { id: 'out', name: '外食', type: 'expense' as const, parent_id: 'var', order: 0 },
  { id: 'nisa', name: 'つみたて投資', type: 'expense' as const, parent_id: 'inv', order: 0 },
];
const entry = (id: string, happened_on: string, category_id: string | null, amount: number, note: string | null = null): EntryRow => ({
  id, type: 'expense', happened_on, category_id, amount, note,
});
const rows = searchRows(
  [
    entry('a', '2025-12-20', 'out', 6000, '忘年会'),
    entry('b', '2026-12-18', 'out', 6500, '忘年会'),
    entry('c', '2026-12-05', 'out', 1200, 'Ｌunch'),
    entry('d', '2026-12-01', 'nisa', 30000),
    entry('e', '2027-01-01', 'nisa', 30000),
    entry('f', '2026-03-02', null, 1200),
  ],
  categoryResolver(categories),
);
const find = (query: string) => matchRows(rows, searchWords(query)).map((r) => r.entry.id);

describe('matchRows', () => {
  it('matches the note, the category and its parent, newest first', () => {
    assert.deepEqual(find('忘年会'), ['b', 'a']);
    assert.deepEqual(find('変動費'), ['b', 'c', 'a']);
    assert.deepEqual(find('未分類'), ['f']);
  });

  it('needs every word, separated by half- or full-width spaces', () => {
    assert.deepEqual(find('外食　忘年'), ['b', 'a']);
    assert.deepEqual(find('外食 投資'), []);
  });

  it('ignores width and case', () => {
    assert.deepEqual(find('LUNCH'), ['c']);
  });

  it('matches an exact amount however it is written', () => {
    for (const query of ['1200', '1,200', '¥1,200', '１２００円']) assert.deepEqual(find(query), ['c', 'f']);
    assert.deepEqual(find('120'), []);
    assert.deepEqual(find('外食 1200'), ['c']);
  });
});

describe('filterRows', () => {
  const ids = (...args: [Parameters<typeof filterRows>[1], Parameters<typeof filterRows>[2]]) =>
    filterRows(rows, ...args, '2026-12-20').map((r) => r.entry.id);

  it('limits the period up to today, except for all', () => {
    assert.deepEqual(ids('year', 'all'), ['b', 'c', 'd', 'f']);
    assert.deepEqual(ids('thisYear', 'all'), ['b', 'c', 'd', 'f']);
    assert.deepEqual(ids('all', 'all'), ['e', 'b', 'c', 'd', 'f', 'a']);
  });

  it('separates investment from spending', () => {
    assert.deepEqual(ids('year', 'investment'), ['d']);
    assert.deepEqual(ids('year', 'spending'), ['b', 'c', 'f']);
  });
});

describe('groupByMonth', () => {
  it('limits the rows but keeps the whole total of each month', () => {
    const groups = groupByMonth(rows, 2);
    assert.deepEqual(groups.map((g) => [g.month, g.rows.length]), [['2027-01', 1], ['2026-12', 1]]);
    assert.deepEqual(groups[1].totals, { spending: 7700, investment: 30000 });
    assert.deepEqual(kindTotals([]), {});
  });
});

describe('recentNotes', () => {
  it('lists each past note once', () => {
    assert.deepEqual(recentNotes(rows, '2026-12-20'), [
      { note: '忘年会', parentName: '変動費' },
      { note: 'Ｌunch', parentName: '変動費' },
    ]);
    assert.equal(recentNotes(rows, '2026-12-20', 1).length, 1);
  });
});
