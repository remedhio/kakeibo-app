import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type { EntryRow } from '@/lib/api/types';
import { endingRepeats, repeatWatchStart } from './repeatEnd';

const TODAY = '2026-12-20';
const repeat = (repeat_id: string, category_id: string, dates: string[], note: string | null = null): EntryRow[] =>
  dates.map((happened_on) => ({
    id: `${repeat_id}${happened_on}`, type: 'expense', amount: 1000, happened_on, category_id, note, repeat_id,
  }));
const idsOf = (rows: EntryRow[], finished: Parameters<typeof endingRepeats>[1] = []) =>
  endingRepeats(rows, finished, TODAY).map((e) => e.id);

describe('endingRepeats', () => {
  it('finds repeats whose last entry is this month or last month', () => {
    const rows = [
      ...repeat('now', 'a', ['2026-11-01', '2026-12-01']),
      ...repeat('past', 'b', ['2026-10-01', '2026-11-01']),
      ...repeat('long', 'c', ['2026-11-01', '2026-12-01', '2027-01-01']),
      ...repeat('old', 'd', ['2026-10-01']),
    ];
    assert.deepEqual(idsOf(rows), ['past2026-11-01', 'now2026-12-01']);
  });

  it('ignores a repeat of a single month and entries without a repeat', () => {
    const [plain] = repeat('x', 'a', ['2026-12-01']);
    assert.deepEqual(idsOf([...repeat('one', 'a', ['2026-12-01']), { ...plain, repeat_id: null }]), []);
  });

  it('ignores a repeat that was registered again separately', () => {
    const ended = repeat('old', 'a', ['2026-11-01', '2026-12-01'], '電気');
    assert.deepEqual(idsOf([...ended, ...repeat('new', 'a', ['2027-01-01'], '電気')]), []);
    assert.deepEqual(idsOf([...ended, ...repeat('new', 'a', ['2027-01-01'], 'ガス')]), ['old2026-12-01']);
  });

  it('hides a finished repeat until it is extended and ends again', () => {
    const rows = repeat('r', 'a', ['2026-11-01', '2026-12-01']);
    assert.deepEqual(idsOf(rows, [{ repeat_id: 'r', last_on: '2026-12-01' }]), []);
    assert.deepEqual(idsOf(rows, [{ repeat_id: 'r', last_on: '2026-06-01' }]), ['r2026-12-01']);
  });

  it('looks back far enough to tell a single month apart', () => {
    assert.equal(repeatWatchStart(TODAY), '2026-10-01');
    assert.equal(repeatWatchStart('2027-01-31'), '2026-11-01');
  });
});
