import assert from 'node:assert/strict';
import { test } from 'node:test';

import { resetCodeFrom } from './resetLink';

test('再設定画面のURLからだけコードを読む', () => {
  assert.equal(resetCodeFrom({ pathname: '/reset-password', search: '?code=abc' }), 'abc');
  assert.equal(resetCodeFrom({ pathname: '/reset-password/', search: '?code=abc' }), 'abc');
  assert.equal(resetCodeFrom({ pathname: '/add', search: '?code=abc' }), null);
  assert.equal(resetCodeFrom({ pathname: '/', search: '?code=abc' }), null);
});

test('コードがないリンクや、別の認証情報は読まない', () => {
  assert.equal(resetCodeFrom({ pathname: '/reset-password', search: '' }), null);
  assert.equal(resetCodeFrom({ pathname: '/reset-password', search: '?code=' }), null);
  assert.equal(resetCodeFrom({ pathname: '/reset-password', search: '?access_token=x&error_description=y' }), null);
});
