import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { fillMissingMonths } from './format';

describe('fillMissingMonths', () => {
  it('fills the gap between the first and last month with zero, across years', () => {
    assert.deepEqual(
      fillMissingMonths([
        { month: '2025-11', amount: 500 },
        { month: '2026-02', amount: 300 },
      ]),
      [
        { month: '2025-11', amount: 500 },
        { month: '2025-12', amount: 0 },
        { month: '2026-01', amount: 0 },
        { month: '2026-02', amount: 300 },
      ]
    );
  });

  it('leaves empty and single-month data as is', () => {
    assert.deepEqual(fillMissingMonths([]), []);
    assert.deepEqual(fillMissingMonths([{ month: '2026-01', amount: 10 }]), [{ month: '2026-01', amount: 10 }]);
  });
});
