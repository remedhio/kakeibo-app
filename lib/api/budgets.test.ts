import assert from 'node:assert/strict';
import { afterEach, describe, it, mock } from 'node:test';

import { fetchBudgets, saveBudget } from './budgets';

afterEach(() => mock.restoreAll());

describe('budgets', () => {
  it('reads only the user’s own budgets', async () => {
    const rows = [{ start_month: '2026-12-01', variable_amount: 80000, special_amount: null }];
    mock.method(globalThis, 'fetch', async (input: string | URL) => {
      const url = new URL(input);
      assert.equal(url.pathname, '/rest/v1/monthly_budgets');
      assert.equal(url.searchParams.get('user_id'), 'eq.me');
      return new Response(JSON.stringify(rows), { status: 200 });
    });
    assert.deepEqual(await fetchBudgets('me'), rows);
  });

  it('replaces the budget of the same month', async () => {
    mock.method(globalThis, 'fetch', async (input: string | URL, init?: RequestInit) => {
      assert.equal(new URL(input).searchParams.get('on_conflict'), 'user_id,start_month');
      assert.match(new Headers(init?.headers).get('Prefer') ?? '', /resolution=merge-duplicates/);
      assert.deepEqual(JSON.parse(String(init?.body)), {
        user_id: 'me', start_month: '2026-12-01', variable_amount: 1, special_amount: null,
      });
      return new Response(null, { status: 201 });
    });
    await saveBudget('me', { start_month: '2026-12-01', variable_amount: 1, special_amount: null });
  });

  it('throws when it cannot be saved', async () => {
    mock.method(globalThis, 'fetch', async () =>
      new Response(JSON.stringify({ code: '42501', message: 'denied' }), { status: 403 }));
    await assert.rejects(
      saveBudget('me', { start_month: '2026-12-01', variable_amount: 1, special_amount: null }),
      { code: '42501' },
    );
  });
});
