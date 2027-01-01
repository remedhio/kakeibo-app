import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type { EntryRow } from '@/lib/api/types';
import { compareWithPrevious } from './compare';

const categories = [
  { id: 'var', name: '変動費', type: 'expense' as const, parent_id: null, order: 0 },
  { id: 'fix', name: '固定費', type: 'expense' as const, parent_id: null, order: 1 },
  { id: 'food', name: '食費', type: 'expense' as const, parent_id: 'var', order: 0 },
  { id: 'out', name: '外食', type: 'expense' as const, parent_id: 'var', order: 1 },
  { id: 'rent', name: '家賃', type: 'expense' as const, parent_id: 'fix', order: 0 },
];
const entry = (happened_on: string, category_id: string, amount: number): EntryRow => ({
  id: `${happened_on}${category_id}`, type: 'expense', happened_on, category_id, amount,
});
const december = new Date(2026, 11, 1);
const now = [entry('2026-12-05', 'food', 3000), entry('2026-12-20', 'food', 1000), entry('2026-12-25', 'food', 9000)];
const before = [
  entry('2026-11-20', 'food', 5000),
  entry('2026-11-10', 'out', 2500),
  entry('2026-11-21', 'out', 8000),
  entry('2026-11-01', 'rent', 90000),
];

describe('compareWithPrevious', () => {
  it('compares this month up to the same day, largest difference first', () => {
    assert.deepEqual(compareWithPrevious(now, before, categories, december, '2026-12-20'), {
      untilDay: 20,
      now: 4000,
      before: 7500,
      categories: [
        { id: 'out', name: '外食', now: 0, before: 2500 },
        { id: 'food', name: '食費', now: 4000, before: 5000 },
      ],
    });
  });

  it('compares whole months for a past month', () => {
    const result = compareWithPrevious(now, before, categories, december, '2027-01-03');
    assert.equal(result?.untilDay, null);
    assert.deepEqual([result?.now, result?.before], [13000, 15500]);
  });

  it('returns null when there is nothing to compare', () => {
    assert.equal(compareWithPrevious(now, before, categories, december, '2026-11-30'), null);
    assert.equal(compareWithPrevious(now, [before[3]], categories, december, '2026-12-20'), null);
    assert.equal(compareWithPrevious(now, before, categories, december, '2026-12-04'), null);
  });
});
