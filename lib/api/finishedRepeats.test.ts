import assert from 'node:assert/strict';
import { afterEach, describe, it, mock } from 'node:test';

import { fetchFinishedRepeats, finishRepeat, unfinishRepeat } from './finishedRepeats';

afterEach(() => mock.restoreAll());

describe('finishedRepeats', () => {
  it('reads only the user’s own rows', async () => {
    const rows = [{ repeat_id: 'r', last_on: '2026-12-01' }];
    mock.method(globalThis, 'fetch', async (input: string | URL) => {
      const url = new URL(input);
      assert.equal(url.pathname, '/rest/v1/finished_repeats');
      assert.equal(url.searchParams.get('user_id'), 'eq.me');
      return new Response(JSON.stringify(rows), { status: 200 });
    });
    assert.deepEqual(await fetchFinishedRepeats('me'), rows);
  });

  it('replaces the row of the same repeat', async () => {
    mock.method(globalThis, 'fetch', async (input: string | URL, init?: RequestInit) => {
      assert.equal(new URL(input).searchParams.get('on_conflict'), 'user_id,repeat_id');
      assert.match(new Headers(init?.headers).get('Prefer') ?? '', /resolution=merge-duplicates/);
      assert.deepEqual(JSON.parse(String(init?.body)), { user_id: 'me', repeat_id: 'r', last_on: '2026-12-01' });
      return new Response(null, { status: 201 });
    });
    await finishRepeat('me', { repeat_id: 'r', last_on: '2026-12-01' });
  });

  it('removes only the row of that repeat', async () => {
    mock.method(globalThis, 'fetch', async (input: string | URL, init?: RequestInit) => {
      const { searchParams } = new URL(input);
      assert.equal(init?.method, 'DELETE');
      assert.deepEqual([searchParams.get('user_id'), searchParams.get('repeat_id')], ['eq.me', 'eq.r']);
      return new Response(null, { status: 204 });
    });
    await unfinishRepeat('me', 'r');
  });
});
