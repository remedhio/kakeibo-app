import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type { EntryRow, EntryType } from './api/types';
import { quickPicks } from './quickPicks';

const category = (id: string, name: string, parent_id: string | null, type: EntryType = 'expense') => ({
  id, name, parent_id, order: 0, type,
});
const categories = [
  category('var', '変動費', null),
  category('fix', '固定費', null),
  category('sal', '給料', null, 'income'),
  category('food', '食費', 'var'),
  category('out', '外食', 'var'),
  category('rent', '家賃', 'fix'),
  category('pay', '給与', 'sal', 'income'),
];
let serial = 0;
const entry = (category_id: string | null, note: string | null, happened_on = '2026-12-01', more: Partial<EntryRow> = {}) =>
  ({ id: String(serial++), category_id, note, happened_on, type: 'expense', amount: 100, ...more }) as EntryRow;
const pick = (entries: EntryRow[]) => quickPicks(entries, categories, '2026-12-20').map((p) => [p.name, p.note]);

describe('quickPicks', () => {
  it('puts the most used pair first, and drops notes that were used only once', () => {
    const entries = [
      entry('out', 'ランチ', '2026-12-10'), entry('out', 'ランチ', '2026-12-11'),
      entry('food', 'スーパー'), entry('food', ' スーパー '), entry('food', 'スーパー'),
      entry('food', 'おせち'), entry('food', null),
    ];
    assert.deepEqual(pick(entries), [['食費', 'スーパー'], ['外食', 'ランチ'], ['食費', '']]);
  });

  it('ignores income, repeated entries, future entries and uncategorized entries', () => {
    const twice = (make: () => EntryRow) => [make(), make()];
    assert.deepEqual(pick([
      ...twice(() => entry('pay', null, '2026-12-01', { type: 'income' })),
      ...twice(() => entry('rent', null, '2026-12-01', { repeat_id: 'r' })),
      ...twice(() => entry('food', null, '2026-12-21')),
      ...twice(() => entry(null, null)),
      entry('out', null),
    ]), []);
  });

  it('shows at most six', () => {
    const entries = Array.from({ length: 16 }, (_, i) => entry('food', `店${i % 8}`));
    assert.equal(pick(entries).length, 6);
  });
});
