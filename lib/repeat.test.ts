import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { repeatRange, repeatScope } from './repeat';
import { createUuid } from './uuid';

const rows = (...dates: string[]) => dates.map((happened_on, i) => ({ id: String(i), happened_on }));
const year = rows(
  ...['2026-12', '2027-01', '2027-02', '2027-03', '2027-04', '2027-05'].map((m) => `${m}-01`),
  ...['2027-06', '2027-07', '2027-08', '2027-09', '2027-10', '2027-11'].map((m) => `${m}-01`)
);

describe('repeatRange', () => {
  it('counts the remaining entries', () => {
    assert.equal(repeatRange(year), '2026年12月〜2027年11月の12件');
    assert.equal(repeatRange(year.slice(0, 1)), '2026年12月の1件');
    assert.equal(repeatRange([]), '');
  });
});

describe('repeatScope', () => {
  it('covers the opened entry and later ones', () => {
    assert.deepEqual(repeatScope(year, '2027-04-01'), {
      count: 8,
      month: '2027年4月',
      shortMonth: '4月',
      until: '11月まで',
      unchanged: '3月までの記録は変わりません。',
    });
  });

  it('adds the year when it differs', () => {
    const scope = repeatScope(year, '2026-12-01');
    assert.equal(scope.count, 12);
    assert.equal(scope.until, '2027年11月まで');
    assert.equal(scope.unchanged, null);
    assert.equal(repeatScope(year, '2027-01-01').unchanged, '2026年12月までの記録は変わりません。');
  });

  it('uses the day when two entries share a month', () => {
    const scope = repeatScope(rows('2027-04-01', '2027-04-20', '2027-05-01'), '2027-04-20');
    assert.equal(scope.count, 2);
    assert.equal(scope.unchanged, '4月20日より前の記録は変わりません。');
  });
});

describe('createUuid', () => {
  it('makes valid ids with and without crypto.randomUUID', () => {
    const pattern = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
    assert.match(createUuid(), pattern);
    const original = Object.getOwnPropertyDescriptor(globalThis, 'crypto')!;
    Object.defineProperty(globalThis, 'crypto', { value: undefined, configurable: true });
    try {
      assert.match(createUuid(), pattern);
      assert.notEqual(createUuid(), createUuid());
    } finally {
      Object.defineProperty(globalThis, 'crypto', original);
    }
  });
});
