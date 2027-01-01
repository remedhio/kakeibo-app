import assert from 'node:assert/strict';
import { afterEach, beforeEach, describe, it, mock } from 'node:test';

import { PlanSync, type PlanApi, type PlanRow } from './planSync';

type Plan = { a?: number; b?: number };

/** 1行だけのデータベース。複数の端末から使う */
function fakeDatabase() {
  let row: PlanRow | null = null;
  let clock = 0;
  const writes: string[] = [];
  const write = (data: unknown, revision: number) =>
    (row = { data: structuredClone(data), revision, updatedAt: `t${++clock}` });
  /** 次の呼び出しだけを失敗させる。lost は、処理は済んで返事だけが失われた場合 */
  let failure: 'refused' | 'lost' | null = null;
  const run = async <T>(action: () => T): Promise<T> => {
    const mode = failure;
    failure = null;
    if (mode === 'refused') throw new Error('Failed to fetch');
    const result = action();
    if (mode === 'lost') throw new Error('Failed to fetch');
    return result;
  };
  const api: PlanApi = {
    load: () => run(() => row),
    create: (data) =>
      run(() => {
        writes.push('create');
        return row ? null : write(data, 1);
      }),
    update: (data, base) =>
      run(() => {
        writes.push('update');
        return row?.revision === base.revision && row.updatedAt === base.updatedAt ? write(data, row.revision + 1) : null;
      }),
    remove: () =>
      run(() => {
        writes.push('remove');
        row = null;
      }),
  };
  return {
    api,
    writes,
    fail: (mode: 'refused' | 'lost') => (failure = mode),
    get row() {
      return row;
    },
  };
}

const same = (x: Plan, y: Plan) => x.a === y.a && x.b === y.b;
const device = (api: PlanApi) =>
  new PlanSync<Plan>({ api, empty: {}, read: (data) => data as Plan, isSame: same, delay: 1000 });

/** 待っている通信の続きを進める */
const settle = () => new Promise((resolve) => setImmediate(resolve));

describe('PlanSync', () => {
  let db: ReturnType<typeof fakeDatabase>;
  beforeEach(() => {
    db = fakeDatabase();
    mock.timers.enable({ apis: ['setTimeout'] });
  });
  afterEach(() => mock.timers.reset());

  const opened = async () => {
    const sync = device(db.api);
    await sync.load();
    return sync;
  };
  const afterPause = async () => {
    mock.timers.tick(1000);
    await settle();
  };

  it('saves once, a second after the last edit', async () => {
    const sync = await opened();
    sync.edit((p) => ({ ...p, a: 1 }));
    mock.timers.tick(900);
    sync.edit((p) => ({ ...p, a: 2 }));
    mock.timers.tick(900);
    assert.deepEqual(db.writes, []);
    assert.equal(sync.getState().save.kind, 'saving');
    await afterPause();
    assert.deepEqual(db.writes, ['create']);
    assert.deepEqual(db.row?.data, { a: 2 });
    assert.equal(sync.getState().save.kind, 'saved');
    assert.equal(sync.hasUnsaved(), false);
  });

  it('creates no row without an edit', async () => {
    const sync = await opened();
    await sync.flush();
    sync.edit((p) => ({ ...p }));
    await afterPause();
    assert.deepEqual(db.writes, []);
  });

  it('saves right away when leaving the screen', async () => {
    const sync = await opened();
    sync.edit((p) => ({ ...p, a: 1 }));
    await sync.flush();
    assert.deepEqual(db.row?.data, { a: 1 });
    await afterPause();
    assert.deepEqual(db.writes, ['create']);
  });

  it('also saves edits made during a save', async () => {
    const sync = await opened();
    sync.edit((p) => ({ ...p, a: 1 }));
    const saving = sync.flush();
    sync.edit((p) => ({ ...p, b: 2 }));
    await saving;
    await afterPause();
    assert.deepEqual(db.row?.data, { a: 1, b: 2 });
    assert.deepEqual(db.writes, ['create', 'update']);
  });

  it('never writes before the first load succeeds', async () => {
    await (await opened()).removeAll();
    const sync = device(db.api);
    db.fail('refused');
    await sync.load();
    assert.equal(sync.getState().load.kind, 'error');
    sync.edit((p) => ({ ...p, a: 1 }));
    await sync.flush();
    assert.deepEqual(db.writes, ['remove']);
    await sync.load();
    assert.equal(sync.getState().load.kind, 'ready');
  });

  it('keeps the input when a save fails, and saves it on retry', async () => {
    const sync = await opened();
    sync.edit((p) => ({ ...p, a: 1 }));
    db.fail('refused');
    await sync.flush();
    assert.equal(sync.getState().save.kind, 'error');
    assert.deepEqual(sync.getState().plan, { a: 1 });
    await sync.load();
    assert.deepEqual(sync.getState().plan, { a: 1 });
    await sync.flush();
    assert.deepEqual(db.row?.data, { a: 1 });
    assert.equal(sync.getState().save.kind, 'saved');
  });

  it('does not report a conflict when only the reply was lost', async () => {
    const sync = await opened();
    for (const a of [1, 2]) {
      sync.edit((p) => ({ ...p, a }));
      db.fail('lost');
      await sync.flush();
      assert.equal(sync.getState().save.kind, 'error');
      await sync.flush();
      assert.equal(sync.getState().save.kind, 'saved');
      assert.equal(db.row?.revision, a);
    }
  });

  it('picks up changes from another device, unless there is unsaved input', async () => {
    const [phone, pc] = [await opened(), await opened()];
    phone.edit(() => ({ a: 1 }));
    await phone.flush();
    await pc.load();
    assert.deepEqual(pc.getState().plan, { a: 1 });

    phone.edit(() => ({ a: 2 }));
    await phone.flush();
    pc.edit((p) => ({ ...p, b: 9 }));
    await pc.load();
    assert.deepEqual(pc.getState().plan, { a: 1, b: 9 });
  });

  const conflicted = async () => {
    const [phone, pc] = [await opened(), await opened()];
    phone.edit(() => ({ a: 1 }));
    pc.edit(() => ({ a: 2 }));
    await phone.flush();
    await pc.flush();
    return { phone, pc };
  };

  it('does not overwrite when two devices make the first save', async () => {
    const { pc } = await conflicted();
    assert.equal(pc.getState().save.kind, 'conflict');
    assert.deepEqual(db.row?.data, { a: 1 });
    assert.deepEqual(pc.getState().plan, { a: 2 });
    // 選ぶまでは、続けて入力しても保存しない
    pc.edit((p) => ({ ...p, b: 3 }));
    await afterPause();
    assert.deepEqual(db.row?.data, { a: 1 });
    assert.deepEqual(pc.getState().plan, { a: 2, b: 3 });
  });

  it('can take the content of the other device', async () => {
    const { pc } = await conflicted();
    pc.useOther();
    assert.deepEqual(pc.getState().plan, { a: 1 });
    assert.equal(pc.hasUnsaved(), false);
  });

  it('can overwrite the other device, but asks again if it changed meanwhile', async () => {
    const { phone, pc } = await conflicted();
    phone.edit(() => ({ a: 5 }));
    await phone.flush();
    await pc.overwriteOther();
    assert.equal(pc.getState().save.kind, 'conflict');
    assert.deepEqual(db.row?.data, { a: 5 });
    await pc.overwriteOther();
    assert.equal(pc.getState().save.kind, 'saved');
    assert.deepEqual(db.row?.data, { a: 2 });
  });

  it('notices a row that was deleted and made again elsewhere', async () => {
    const phone = await opened();
    phone.edit(() => ({ a: 1 }));
    await phone.flush();
    const pc = await opened();
    await phone.removeAll();
    phone.edit(() => ({ a: 7 }));
    await phone.flush();
    assert.equal(db.row?.revision, 1);
    pc.edit(() => ({ a: 2 }));
    await pc.flush();
    assert.equal(pc.getState().save.kind, 'conflict');
  });

  it('removes everything, and keeps the input if that fails', async () => {
    const sync = await opened();
    sync.edit(() => ({ a: 1 }));
    await sync.flush();
    db.fail('refused');
    await assert.rejects(sync.removeAll());
    assert.deepEqual(sync.getState().plan, { a: 1 });
    await sync.removeAll();
    assert.equal(db.row, null);
    assert.deepEqual(sync.getState().plan, {});
    await afterPause();
    assert.equal(db.row, null);
  });

  it('forgets the plan and stops saving after stop', async () => {
    const sync = await opened();
    sync.edit(() => ({ a: 1 }));
    sync.stop();
    await afterPause();
    assert.deepEqual(db.writes, []);
    assert.deepEqual(sync.getState().plan, {});
  });
});
