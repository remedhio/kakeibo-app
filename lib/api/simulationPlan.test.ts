import assert from 'node:assert/strict';
import { afterEach, describe, it, mock } from 'node:test';

import { simulationPlanApi } from './simulationPlan';

type Request = { method?: string; query: string; body: unknown };

/** 通信だけを差し替えて、1回分の返事を決める */
function stubFetch(status: number, body: unknown) {
  const requests: Request[] = [];
  mock.method(globalThis, 'fetch', async (input: string | URL, init?: RequestInit) => {
    const url = new URL(input);
    assert.equal(url.pathname, '/rest/v1/simulation_plans');
    const sent = init?.body ? JSON.parse(String(init.body)) : undefined;
    requests.push({ method: init?.method, query: decodeURIComponent(url.search), body: sent });
    return new Response(JSON.stringify(body), { status });
  });
  return requests;
}

const api = simulationPlanApi('user-1');
const stored = { data: { a: 1 }, revision: 3, updated_at: '2027-01-01T00:00:00.123456+00:00' };
const row = { data: stored.data, revision: 3, updatedAt: stored.updated_at };

afterEach(() => mock.restoreAll());

describe('simulationPlanApi', () => {
  it('returns null when nothing has been saved', async () => {
    const requests = stubFetch(200, []);
    assert.equal(await api.load(), null);
    assert.match(requests[0].query, /user_id=eq\.user-1/);
  });

  it('updates only the revision it has read, and keeps the plan out of the URL', async () => {
    const requests = stubFetch(200, { ...stored, revision: 4 });
    assert.equal((await api.update({ salary: 98765 }, row))?.revision, 4);
    const [{ method, query, body }] = requests;
    assert.equal(method, 'PATCH');
    assert.match(query, /user_id=eq\.user-1/);
    assert.match(query, /revision=eq\.3/);
    assert.ok(query.includes(`updated_at=eq.${stored.updated_at}`));
    assert.ok(!query.includes('98765'));
    assert.deepEqual(body, { data: { salary: 98765 } });
  });

  it('returns null when another device has saved first', async () => {
    // 1行を求めて0行だったときの、PostgREST の返事
    stubFetch(406, { code: 'PGRST116', details: 'The result contains 0 rows', message: 'JSON object requested' });
    assert.equal(await api.update({}, row), null);
    mock.restoreAll();
    stubFetch(409, { code: '23505', message: 'duplicate key value' });
    assert.equal(await api.create({}), null);
  });

  it('throws other failures', async () => {
    stubFetch(403, { code: '42501', message: 'denied' });
    await assert.rejects(api.create({}), { code: '42501' });
    await assert.rejects(api.update({}, row), { code: '42501' });
    await assert.rejects(api.remove(), { code: '42501' });
  });
});
