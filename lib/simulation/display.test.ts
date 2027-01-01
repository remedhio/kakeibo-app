import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { chartTicks, formatMan, parseNumberInput } from './display';

describe('parseNumberInput', () => {
  it('accepts commas, full-width digits and pasted amounts', () => {
    const parse = (text: string) => parseNumberInput(text, { digits: 10 });
    assert.equal(parse('1,700,000'), '1700000');
    assert.equal(parse('１２３．５'), '123');
    assert.equal(parse('¥0050'), '50');
    assert.equal(parse('-20'), '20');
    assert.equal(parse('abc'), '');
    assert.equal(parse('123456789012'), '1234567890');
  });

  it('keeps decimals only when asked', () => {
    const parse = (text: string) => parseNumberInput(text, { digits: 5, decimals: 2 });
    assert.equal(parse('12.345'), '12.34');
    assert.equal(parse('12.'), '12');
    assert.equal(parse('．５'), '0.5');
    assert.equal(parse('1234567.8'), '12345.8');
  });

  it('keeps a leading minus only when asked', () => {
    const parse = (text: string) => parseNumberInput(text, { digits: 10, signed: true });
    assert.equal(parse('-12,000'), '-12000');
    assert.equal(parse('−１２'), '-12');
    assert.equal(parse('-'), '-');
    assert.equal(parse('12-3'), '123');
  });
});

describe('chartTicks', () => {
  const labels = (top: number) => chartTicks(top).map((t) => t.label);

  it('uses round steps, at most four', () => {
    assert.deepEqual(labels(15_730_000), ['0', '500万', '1,000万', '1,500万']);
    assert.deepEqual(labels(1_000_000_000), ['0', '2.5億', '5億', '7.5億', '10億']);
  });

  it('puts negative steps below zero', () => {
    const ticks = chartTicks(10_000_000, -12_000_000).map((t) => t.label);
    assert.deepEqual(ticks, ['−1,000万', '−500万', '0', '500万', '1,000万']);
  });

  it('shows only zero for tiny, zero and broken values', () => {
    for (const top of [0, 1, 39999, NaN, -5]) assert.deepEqual(labels(top), ['0']);
  });
});

describe('formatMan', () => {
  it('never shows a negative zero', () => {
    assert.equal(formatMan(-3000), '0');
    assert.equal(formatMan(-1_234_567), '-123');
  });
});
