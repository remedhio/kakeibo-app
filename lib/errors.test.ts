import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { failureMessage, isNetworkError } from './errors';

describe('isNetworkError', () => {
  it('recognises the fetch failure message of each browser', () => {
    assert.equal(isNetworkError({ message: 'TypeError: Failed to fetch' }), true);
    assert.equal(isNetworkError({ message: 'TypeError: Load failed' }), true);
    assert.equal(isNetworkError({ message: 'NetworkError when attempting to fetch resource.' }), true);
    assert.equal(isNetworkError({ status: 0 }), true);
  });

  it('does not treat server errors as network errors', () => {
    assert.equal(isNetworkError({ message: 'permission denied', status: 403 }), false);
  });
});

describe('failureMessage', () => {
  it('explains a network failure in Japanese', () => {
    assert.match(failureMessage('保存に失敗しました', new TypeError('Failed to fetch')), /^保存に失敗しました。通信できませんでした。/);
  });

  it('keeps the server reason', () => {
    assert.equal(failureMessage('削除に失敗しました', { message: 'permission denied' }), '削除に失敗しました。permission denied');
  });

  it('falls back when there is no reason', () => {
    assert.equal(failureMessage('削除に失敗しました', null), '削除に失敗しました。もう一度お試しください。');
  });
});
