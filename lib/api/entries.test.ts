import assert from 'node:assert/strict';
import { afterEach, describe, it, mock } from 'node:test';

import { createFixedExpenseEntries, fetchCategoryAmountTotals, insertEntry, sumAmountsByCategory } from './entries';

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

type Reply = { status: number; body?: unknown; headers?: Record<string, string> } | Error;

/** 通信だけを差し替える。返事は順に使い、足りなければ失敗させる */
function stubFetch(...replies: Reply[]) {
  const requests: { call: string; body: unknown }[] = [];
  mock.method(globalThis, 'fetch', async (input: string | URL | Request, init?: RequestInit) => {
    const call = `${init?.method} ${new URL(input instanceof Request ? input.url : input).pathname}`;
    requests.push({ call, body: init?.body ? JSON.parse(String(init.body)) : undefined });
    const reply = replies.shift();
    assert.ok(reply, `unexpected request: ${call}`);
    if (reply instanceof Error) throw reply;
    return new Response(reply.body === undefined ? null : JSON.stringify(reply.body), {
      status: reply.status,
      headers: reply.headers,
    });
  });
  return requests;
}

afterEach(() => mock.restoreAll());

describe('fetchCategoryAmountTotals', () => {
  const row = (id: string, amount: number, category_id: string | null = 'food') => ({ id, amount, category_id, type: 'expense' });

  it('keeps fetching when the server returns only part of the rows', async () => {
    const requests = stubFetch(
      { status: 206, body: [row('1', 100), row('2', 200)], headers: { 'content-range': '0-1/3' } },
      { status: 200, body: [row('3', 50, null)], headers: { 'content-range': '0-0/1' } }
    );
    const { byCategory, uncategorized } = await fetchCategoryAmountTotals('user-1');
    assert.equal(byCategory.get('food'), 300);
    assert.deepEqual(uncategorized, { income: 0, expense: 50 });
    assert.equal(requests.length, 2);
  });

  it('asks only once when everything fits', async () => {
    const requests = stubFetch({ status: 200, body: [row('1', 100)], headers: { 'content-range': '0-0/1' } });
    await fetchCategoryAmountTotals('user-1');
    assert.equal(requests.length, 1);
  });

  it('fails instead of showing a partial total', async () => {
    stubFetch(
      { status: 206, body: [row('1', 100)], headers: { 'content-range': '0-0/2' } },
      { status: 403, body: { code: '42501', message: 'denied' } }
    );
    await assert.rejects(fetchCategoryAmountTotals('user-1'), { code: '42501' });
  });
});

describe('insertEntry', () => {
  it('sends the given id', async () => {
    const requests = stubFetch({ status: 201 });
    await insertEntry({ id: 'entry-1', amount: 100 });
    assert.deepEqual(requests, [{ call: 'POST /rest/v1/entries', body: { id: 'entry-1', amount: 100 } }]);
  });

  it('succeeds when an earlier attempt already saved the same id', async () => {
    stubFetch({ status: 409, body: { code: '23505', message: 'duplicate key value' } });
    await insertEntry({ id: 'entry-1', amount: 100 });
  });

  it('throws other failures', async () => {
    stubFetch({ status: 403, body: { code: '42501', message: 'denied' } });
    await assert.rejects(insertEntry({ id: 'entry-1', amount: 100 }), { code: '42501' });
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

  const functionNotFound: Reply = {
    status: 404,
    body: {
      code: 'PGRST202',
      message: 'Could not find the function public.create_fixed_expense_entries in the schema cache',
      details: null,
      hint: null,
    },
  };

  const RPC = 'POST /rest/v1/rpc/create_fixed_expense_entries';
  const INSERT = 'POST /rest/v1/entries';
  /** 登録済みかを確かめる読み取り */
  const CHECK = 'GET /rest/v1/entries';
  const notRegistered: Reply = { status: 200, body: [] };

  it('returns the count from the RPC without inserting again', async () => {
    const requests = stubFetch(notRegistered, { status: 200, body: 3 });
    assert.equal(await createFixedExpenseEntries(params), 3);
    assert.deepEqual(requests.map((r) => r.call), [CHECK, RPC]);
  });

  it('registers nothing when an earlier attempt already did', async () => {
    const requests = stubFetch({ status: 200, body: params.dates.map((happened_on, i) => ({ id: `${i}`, happened_on })) });
    assert.equal(await createFixedExpenseEntries(params), 3);
    assert.deepEqual(requests.map((r) => r.call), [CHECK]);
  });

  it('continues a repeat unless the continuation is already registered', async () => {
    const more = { ...params, after: '2025-12-31' };
    const first = { id: 'a', happened_on: '2025-12-31' };
    const requests = stubFetch({ status: 200, body: [first] }, { status: 200, body: 3 });
    assert.equal(await createFixedExpenseEntries(more), 3);
    assert.deepEqual(requests.map((r) => r.call), [CHECK, RPC]);

    mock.restoreAll();
    const again = stubFetch({ status: 200, body: [first, { id: 'b', happened_on: '2026-01-31' }] });
    assert.equal(await createFixedExpenseEntries(more), 1);
    assert.deepEqual(again.map((r) => r.call), [CHECK]);
  });

  it('registers nothing when it cannot tell whether an earlier attempt did', async () => {
    const requests = stubFetch(new TypeError('Failed to fetch'));
    await assert.rejects(createFixedExpenseEntries(params), { message: /Failed to fetch/ });
    assert.deepEqual(requests.map((r) => r.call), [CHECK]);
  });

  it('inserts every month in one request when the RPC is not deployed', async () => {
    const requests = stubFetch(notRegistered, functionNotFound, { status: 201 });
    assert.equal(await createFixedExpenseEntries(params), 3);
    assert.deepEqual(requests.map((r) => r.call), [CHECK, RPC, INSERT]);
    assert.deepEqual(
      requests[2].body,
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
    const requests = stubFetch(notRegistered, functionNotFound, { status: 403, body: { code: '42501', message: 'denied' } });
    await assert.rejects(createFixedExpenseEntries(params), { code: '42501' });
    assert.equal(requests.length, 3);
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
      const requests = stubFetch(notRegistered, reply);
      await assert.rejects(createFixedExpenseEntries(params), expected);
      assert.deepEqual(requests.map((r) => r.call), [CHECK, RPC]);
    });
  }
});
