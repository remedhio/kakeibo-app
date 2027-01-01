import assert from 'node:assert/strict';
import { afterEach, describe, it, mock } from 'node:test';

import { fetchEntriesInPeriod } from './recentEntries';

describe('fetchEntriesInPeriod', () => {
  afterEach(() => mock.restoreAll());

  it('keeps fetching when the server returns fewer rows than match', async () => {
    const ids = ['a', 'b', 'c', 'd', 'e'];
    const urls: URL[] = [];
    mock.method(globalThis, 'fetch', async (input: string | URL) => {
      const url = new URL(input);
      urls.push(url);
      const after = url.searchParams.get('id')?.replace('gt.', '') ?? '';
      const rest = ids.filter((id) => id > after);
      const page = rest.slice(0, 2);
      return new Response(JSON.stringify(page.map((id) => ({ id, amount: 1, categories: null }))), {
        status: 200,
        headers: { 'Content-Range': `0-${page.length - 1}/${rest.length}` },
      });
    });

    const rows = await fetchEntriesInPeriod('me', '2026-01-01', '2026-12-31');
    assert.deepEqual(rows.map((r) => r.id), ids);
    assert.equal(urls.length, 3);
    for (const url of urls) {
      assert.equal(url.searchParams.get('user_id'), 'eq.me');
      assert.deepEqual(url.searchParams.getAll('happened_on'), ['gte.2026-01-01', 'lte.2026-12-31']);
    }
  });
});
