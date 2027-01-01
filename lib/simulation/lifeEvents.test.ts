import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  CUSTOM_EVENT,
  EVENT_PRESETS,
  lastAge,
  moveEvent,
  newEvent,
  setKind,
  setLastAge,
  setTiming,
  timingOf,
  toLifePlan,
  type LifeConditions,
  type SavedEvent,
} from './lifeData';
import { simulateLifePlan } from './lifePlan';
import { EMPTY_PLAN, readPlanData } from './planData';

const life: LifeConditions = {
  ...EMPTY_PLAN.life, age: 30, salary: 500, partner: 'married', partnerAge: 30, partnerSalary: 400, careCost: 0,
  raisePercent: 0, inflationPercent: 0,
};
const event = (change: Partial<SavedEvent>): SavedEvent => ({ ...newEvent(CUSTOM_EVENT, 'x', life), ...change });
const run = (...events: SavedEvent[]) =>
  simulateLifePlan(toLifePlan({ ...life, events }, { deposit: 0, cash: 0, investment: 0, returnPercent: 0 }, 0)!);
const agesWhere = (years: ReturnType<typeof run>, test: (y: (typeof years)[number]) => boolean) =>
  years.filter(test).map((y) => y.age);

describe('life events', () => {
  it('happen every year of a span, by month or by year', () => {
    const years = run(event({ label: '習い事', age: 35, untilAge: 37, amount: 2, monthly: true }));
    assert.deepEqual(agesWhere(years, (y) => y.large === 24), [35, 36, 37]);
    assert.ok(years[5].events.includes('習い事（37歳まで）'));
    assert.deepEqual([years[6].ongoing, years[7].ongoing, years[8].ongoing], [['習い事'], ['習い事'], []]);
    const income = run(event({ kind: 'income', age: 35, untilAge: 36, amount: 50 }));
    assert.deepEqual(agesWhere(income, (y) => y.lumpSum === 50), [35, 36]);
  });

  it('happen once, or every few years until an age', () => {
    assert.deepEqual(agesWhere(run(event({ age: 40, amount: 10 })), (y) => y.large > 0), [40]);
    // 前の版で保存した、くり返すイベント
    const until74 = agesWhere(run(event({ age: 40, amount: 10, repeatYears: 17 })), (y) => y.large > 0);
    assert.deepEqual(until74, [40, 57, 74]);
    const until57 = run(event({ age: 40, amount: 10, repeatYears: 17, untilAge: 60 }));
    assert.deepEqual(agesWhere(until57, (y) => y.large > 0), [40, 57]);
  });

  it('change the salary of either person, for a while or for good', () => {
    const own = run(event({ kind: 'job', age: 35, untilAge: 36, amount: 300 }));
    assert.deepEqual(own.slice(4, 8).map((y) => y.self.fullSalary), [500, 300, 300, 500]);
    const partner = run(event({ kind: 'job', who: 'partner', label: '転職', age: 35, amount: 600 }));
    assert.deepEqual([partner[4], partner[5], partner[20]].map((y) => y.partner.fullSalary), [400, 600, 600]);
    assert.equal(partner[5].self.fullSalary, 500);
    assert.ok(partner[5].events.includes('転職（配偶者）'));
  });

  it('stop the salary of the person who takes a break', () => {
    const years = run(event({ kind: 'break', who: 'partner', age: 35, years: 2 }));
    assert.deepEqual(years.slice(4, 8).map((y) => y.partner.fullSalary), [400, 0, 0, 400]);
    assert.ok(years.every((y) => y.age >= 65 || y.self.fullSalary > 0));
  });

  it('of a partner are ignored without a partner', () => {
    const single = { ...life, partner: 'none' as const, events: [event({ kind: 'job', who: 'partner', amount: 9 })] };
    assert.deepEqual(toLifePlan(single, { deposit: 0, cash: 0, investment: 0, returnPercent: 0 }, 0)!.events, []);
  });
});

describe('editing an event', () => {
  it('switches the timing, and keeps the length when it moves', () => {
    const once = event({ age: 40 });
    const span = { ...once, ...setTiming(once, 'span', 95) };
    assert.deepEqual([timingOf(once), timingOf(span), lastAge(span)], ['once', 'span', 44]);
    const moved = { ...span, ...moveEvent(span, 50, 95) };
    assert.deepEqual([moved.age, lastAge(moved)], [50, 54]);
    assert.equal(lastAge({ ...span, ...moveEvent(span, 93, 95) }), 95);
    const repeat = { ...span, ...setTiming(span, 'repeat', 95) };
    assert.deepEqual([timingOf(repeat), lastAge(repeat)], ['repeat', 74]);
    assert.equal(timingOf({ ...repeat, ...setTiming(repeat, 'once', 95) }), 'once');
  });

  it('keeps the length of a break in years', () => {
    const rest = event({ kind: 'break', age: 40, years: 1 });
    const longer = { ...rest, ...setLastAge(rest, 44) };
    assert.deepEqual([longer.years, lastAge(longer)], [5, 44]);
    assert.equal(lastAge({ ...longer, ...moveEvent(longer, 50, 95) }), 54);
  });

  it('does not turn a cost into a salary', () => {
    const cost = event({ amount: 20 });
    assert.equal(setKind(cost, 'job', life).amount, 500);
    assert.deepEqual(setKind(cost, 'income', life), { kind: 'income' });
    assert.equal({ ...cost, ...setKind(cost, 'job', life), ...setKind({ ...cost, kind: 'job' }, 'expense', life) }.amount, 0);
  });
});

describe('saved events', () => {
  it('from the first version keep their meaning', () => {
    const old = { id: 'car', kind: 'expense', label: '車を買う', age: 36, amount: 200, years: 1, repeatYears: 10 };
    const [read] = readPlanData({ life: { events: [old] } }).life.events;
    assert.deepEqual(read, { ...old, who: 'self', untilAge: null, monthly: false });
    assert.deepEqual(read, { ...newEvent(EVENT_PRESETS[2], 'car', life), age: 36 });
  });

  it('stay while the name is empty', () => {
    const [read] = readPlanData({ life: { events: [event({})] } }).life.events;
    assert.equal(read.label, '');
  });
});
