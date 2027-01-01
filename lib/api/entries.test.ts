import assert from 'node:assert/strict';
import { afterEach, describe, it, mock } from 'node:test';

import { createFixedExpenseEntries, sumAmountsByCategory } from './entries';

describe('sumAmountsByCategory', () => {
  it('aggregates amounts per category_id', () => {
    const rows = [
      { category_id: 'a', amount: 100 },
      { category_id: 'b', amount: 50 },
      { category_id: 'a', amount: 30 },
    ];
    const map = sumAmountsByCategory(rows);
    assert.equal(map.get('a'), 130);
    assert.equal(map.get('b'), 50);
    assert.equal(map.size, 2);
  });

  it('skips rows without category_id', () => {
    const rows = [
      { category_id: 'a', amount: 100 },
      { category_id: null, amount: 50 },
    ];
    const map = sumAmountsByCategory(rows);
    assert.equal(map.get('a'), 100);
    assert.equal(map.size, 1);
  });

  it('returns an empty map for no rows', () => {
    const map = sumAmountsByCategory([]);
    assert.equal(map.size, 0);
  });
});

describe('createFixedExpenseEntries', () => {
  const params = {
    userId: 'user-1',
    type: 'expense' as const,
    amount: 80000,
    categoryId: 'category-1',
    note: '家賃',
    dates: ['2026-01-31', '2026-02-28', '2026-03-31'],
    repeatId: 'repeat-1',
  };

  type Reply = { status: number; body?: unknown } | Error;
  const functionNotFound: Reply = {
    status: 404,
    body: {
      code: 'PGRST202',
      message: 'Could not find the function public.create_fixed_expense_entries in the schema cache',
      details: null,
      hint: null,
    },
  };

  /** 通信だけを差し替える。返事は順に使い、足りなければ失敗させる */
  function stubFetch(...replies: Reply[]) {
    const requests: { path: string; body: unknown }[] = [];
    mock.method(globalThis, 'fetch', async (input: string | URL | Request, init?: RequestInit) => {
      const { pathname } = new URL(input instanceof Request ? input.url : input);
      requests.push({ path: pathname, body: JSON.parse(String(init?.body)) });
      const reply = replies.shift();
      assert.ok(reply, `unexpected request: ${pathname}`);
      if (reply instanceof Error) throw reply;
      return new Response(reply.body === undefined ? null : JSON.stringify(reply.body), { status: reply.status });
    });
    return requests;
  }

  const RPC = '/rest/v1/rpc/create_fixed_expense_entries';
  const ENTRIES = '/rest/v1/entries';

  afterEach(() => mock.restoreAll());

  it('returns the count from the RPC without inserting again', async () => {
    const requests = stubFetch({ status: 200, body: 3 });
    assert.equal(await createFixedExpenseEntries(params), 3);
    assert.deepEqual(requests.map((r) => r.path), [RPC]);
  });

  it('inserts every month in one request when the RPC is not deployed', async () => {
    const requests = stubFetch(functionNotFound, { status: 201 });
    assert.equal(await createFixedExpenseEntries(params), 3);
    assert.deepEqual(requests.map((r) => r.path), [RPC, ENTRIES]);
    assert.deepEqual(
      requests[1].body,
      params.dates.map((happened_on) => ({
        type: 'expense',
        amount: 80000,
        happened_on,
        category_id: 'category-1',
        note: '家賃',
        user_id: 'user-1',
        repeat_id: 'repeat-1',
      }))
    );
  });

  it('throws when the fallback insert fails', async () => {
    const requests = stubFetch(functionNotFound, { status: 403, body: { code: '42501', message: 'denied' } });
    await assert.rejects(createFixedExpenseEntries(params), { code: '42501' });
    assert.equal(requests.length, 2);
  });

  const otherFailures: [string, Reply, object][] = [
    ['the response is lost', new TypeError('Failed to fetch'), { message: /Failed to fetch/ }],
    ['the connection drops with an unfamiliar message', new TypeError('terminated'), { message: /terminated/ }],
    ['the gateway times out', { status: 504, body: { message: 'upstream timeout' } }, { message: 'upstream timeout' }],
    ['the function raises', { status: 400, body: { code: 'P0001', message: 'not authenticated' } }, { code: 'P0001' }],
    ['permission is denied', { status: 403, body: { code: '42501', message: 'denied' } }, { code: '42501' }],
  ];
  for (const [name, reply, expected] of otherFailures) {
    it(`throws without inserting when ${name}`, async () => {
      const requests = stubFetch(reply);
      await assert.rejects(createFixedExpenseEntries(params), expected);
      assert.deepEqual(requests.map((r) => r.path), [RPC]);
    });
  }
});
