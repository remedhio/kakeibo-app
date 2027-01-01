import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { forecastAssets, roundToMan, type AssetPlan } from './assets';

// design/Future.dc.html の見本の条件
const SAMPLE: AssetPlan = {
  cash: 1_800_000,
  investment: 1_200_000,
  monthlySaving: 62_000,
  monthlyInvestment: 30_000,
  annualReturn: 3,
  cutback: { amount: 5_000, to: 'investment' },
};

describe('forecastAssets', () => {
  it('matches the design after 10 years', () => {
    const shown = roundToMan(forecastAssets(SAMPLE, 120));
    assert.deepEqual(shown, { total: 1573, cash: 924, investment: 579, cutback: 70 });
  });

  it('adds no interest to a cutback kept as savings', () => {
    const r = forecastAssets({ ...SAMPLE, cutback: { amount: 5_000, to: 'saving' } }, 120);
    assert.equal(r.cutback, 600_000);
  });

  it('keeps negative savings and works without any return', () => {
    const r = forecastAssets({ ...SAMPLE, monthlySaving: -20_000, annualReturn: 0 }, 120);
    assert.deepEqual([r.cash, r.investment], [-600_000, 4_800_000]);
  });
});
