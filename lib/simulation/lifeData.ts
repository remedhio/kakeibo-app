import {
  choiceField,
  integerField,
  isRecord,
  listField,
  numberField,
  readFields,
  textField,
  type ValuesOf,
} from './fields';
import { REPEAT_UNTIL_AGE, type LifeEvent, type LifePlan } from './lifePlan';

// ライフプランの、保存する条件。金額の単位は万円。
// 本人の年齢、年収、資産、毎月の支出は空欄（null）から始め、計算では0とみなす。
// 制度や世の中の数字と、これから起きることの金額には、仮の数字を入れておく

export const AGE_RANGE = { min: 18, max: 80 } as const;
/** 入力できる額の上限（万円） */
export const MAX_MAN = 99_999;
const MAX_EVENTS = 30;
export const MAX_EVENT_NAME = 30;
export const MAX_CHILDREN = 3;

const man = <T extends number | null>(initial: T) => numberField(initial, 0, MAX_MAN);
const age = (initial: number) => integerField(initial, 0, 120);
const percent = (initial: number, min: number, max: number) => numberField(initial, min, max);

/**
 * 画面で足すライフイベント。amount は、出ていくお金、入ってくるお金、年収が変わるなら新しい年収。
 * 起き方は、untilAge と repeatYears で決まる。どちらもなければ1回だけ（年収は、そのままずっと）
 */
const EVENT_FIELDS = {
  id: textField(64),
  kind: choiceField('expense', ['expense', 'income', 'job', 'break']),
  label: textField(MAX_EVENT_NAME),
  /** 年収が変わる人、休む人 */
  who: choiceField('self', ['self', 'partner']),
  age: age(0),
  /** 最後の年齢 */
  untilAge: integerField(null, 0, 120),
  amount: man(0),
  /** 毎年続くとき、amount が月の額 */
  monthly: choiceField(false, [true, false]),
  /** 休む年数 */
  years: integerField(1, 1, 60),
  /** くり返す間隔。くり返さなければ null */
  repeatYears: integerField(null, 2, 30),
};

export type SavedEvent = ValuesOf<typeof EVENT_FIELDS> & { id: string; label: string };

function readEvent(value: unknown): SavedEvent | null {
  if (!isRecord(value)) return null;
  const event = readFields(EVENT_FIELDS, value);
  // 名前を消した途中でも保存されるので、名前がないだけなら残す
  return event.id && event.age ? { ...event, id: event.id, label: event.label ?? '' } : null;
}

export const LIFE_FIELDS = {
  // 家族
  age: integerField(null, AGE_RANGE.min, AGE_RANGE.max),
  endAge: integerField(95, 80, 105),
  partner: choiceField('none', ['none', 'married', 'planned']),
  partnerAge: integerField(null, AGE_RANGE.min, AGE_RANGE.max),
  marriageAge: age(35),
  marriageCost: man(300),
  marriageLivingCost: man(5),
  children: integerField(0, 0, MAX_CHILDREN),
  child1: integerField(-1, -10, 25),
  child2: integerField(-3, -10, 25),
  child3: integerField(-5, -10, 25),

  // 産休と育休
  birthParent: choiceField('partner', ['self', 'partner']),
  selfLeaveMonths: integerField(1, 0, 24),
  partnerLeaveMonths: integerField(10, 0, 24),
  shortTimeBy: choiceField('none', ['none', 'self', 'partner']),
  shortTimeUntilAge: integerField(3, 1, 9),
  shortTimePayPercent: percent(75, 50, 100),
  birthCost: man(60),
  childLivingCost: man(3),

  // 収入
  salary: man(null),
  bonus: man(null),
  raisePercent: percent(2, 0, 5),
  retireAge: integerField(65, 50, 75),
  payFrom60Percent: percent(70, 0, 100),
  retirementBenefit: man(null),
  partnerSalary: man(null),
  partnerRetireAge: integerField(65, 50, 75),

  // 控除
  ideco: man(0),
  idecoBalance: man(0),
  otherDeduction: man(0),

  // 生活費
  livingCost: man(null),
  livingAfterRetirePercent: percent(90, 50, 120),
  yearlyExtra: man(0),

  // 住まい
  home: choiceField('rent', ['rent', 'own', 'planToBuy']),
  rent: man(null),
  loanPayment: man(null),
  loanYearsLeft: integerField(0, 0, 40),
  buyAge: age(38),
  housePrice: man(4000),
  downPayment: man(400),
  loanYears: integerField(35, 10, 40),
  loanRatePercent: percent(1.5, 0, 6),
  housingCreditCap: man(14),
  homeUpkeep: man(2.5),
  loanInsured: choiceField(true, [true, false]),
  loanType: choiceField('single', ['single', 'pair', 'jointDebt', 'jointGuarantee']),
  loanInsuredTogether: choiceField(false, [true, false]),
  loanSelfSharePercent: percent(50, 0, 100),
  // ペアローンの配偶者の分。null なら、額は半分、期間と金利は自分と同じ
  partnerLoanAmount: man(null),
  partnerLoanYears: integerField(null, 10, 40),
  partnerLoanRatePercent: numberField(null, 0, 6),
  partnerLoanPayment: man(null),
  partnerLoanYearsLeft: integerField(0, 0, 40),

  // 教育
  schooling: choiceField('public', ['public', 'privateFromHigh', 'privateFromJunior']),
  university: choiceField('private', ['national', 'private', 'none']),
  studentAllowance: man(0),

  // 投資と預金
  account: choiceField('nisa', ['nisa', 'taxable']),
  depositRatePercent: percent(0.3, 0, 3),

  // 年金
  pensionFrom: choiceField('salary', ['salary', 'manual']),
  pensionAmount: man(null),
  pensionStartAge: integerField(65, 60, 75),
  pensionLevelPercent: percent(90, 60, 100),

  // 保険
  lifePremium: man(null),
  medicalPremium: man(null),
  insuredUntilAge: age(65),
  selfDeathBenefit: man(null),
  partnerDeathBenefit: man(null),
  disabilityBenefit: man(0),

  // そのほか
  careCost: man(500),
  inflationPercent: percent(1.5, 0, 5),
  events: listField(readEvent, MAX_EVENTS),
};

export type LifeConditions = ValuesOf<typeof LIFE_FIELDS>;

type EventPreset = Pick<SavedEvent, 'kind' | 'label'> & Partial<Pick<SavedEvent, 'amount' | 'years' | 'repeatYears'>>;

/** 名前も金額も、自分で決めるイベント */
export const CUSTOM_EVENT: EventPreset = { kind: 'expense', label: '' };

/** 足せるライフイベント。金額は仮の数字 */
export const EVENT_PRESETS: EventPreset[] = [
  { kind: 'expense', label: '結婚式や旅行', amount: 300 },
  { kind: 'expense', label: '引っ越し', amount: 50 },
  { kind: 'expense', label: '車を買う', amount: 200, repeatYears: 10 },
  { kind: 'expense', label: 'リフォーム', amount: 300 },
  { kind: 'expense', label: '親の介護', amount: 200 },
  { kind: 'expense', label: '学び直し、留学', amount: 200 },
  { kind: 'job', label: '転職、独立', amount: 600 },
  { kind: 'break', label: '仕事を休む', years: 1 },
  { kind: 'income', label: '相続や贈与', amount: 500 },
  { kind: 'income', label: '保険の満期', amount: 200 },
];

export const canAddEvent = (events: SavedEvent[]) => events.length < MAX_EVENTS;

/** 5年後に起きるものとして足す */
export function newEvent(preset: EventPreset, id: string, life: LifeConditions): SavedEvent {
  return {
    id,
    age: Math.min(life.endAge, (life.age ?? 30) + 5),
    who: 'self',
    untilAge: null,
    amount: 0,
    monthly: false,
    years: 1,
    repeatYears: null,
    ...preset,
  };
}

export const childAges = (life: LifeConditions) => [life.child1, life.child2, life.child3].slice(0, life.children);

/** 配偶者がいなければ、1人で借りる */
export const loanTypeOf = (life: LifeConditions) => (life.partner === 'none' ? 'single' : life.loanType);

/** ペアローンで、配偶者が借りる額。決めていなければ半分 */
export const partnerLoanOf = (life: LifeConditions) => {
  const total = Math.max(0, life.housePrice - life.downPayment);
  return Math.min(total, life.partnerLoanAmount ?? total / 2);
};

/** イベントの起き方 */
export type EventTiming = 'once' | 'span' | 'repeat';

export const timingOf = (event: SavedEvent): EventTiming =>
  event.kind === 'break' ? 'span' : event.repeatYears ? 'repeat' : event.untilAge !== null ? 'span' : 'once';

/** 最後の年齢 */
export const lastAge = (event: SavedEvent) =>
  event.kind === 'break'
    ? event.age + event.years - 1
    : Math.max(event.age, event.untilAge ?? (event.repeatYears ? REPEAT_UNTIL_AGE : event.age));

/** 始まる年齢を変える。続く年数は変えない */
export const moveEvent = (event: SavedEvent, age: number, endAge: number): Partial<SavedEvent> => ({
  age,
  untilAge: event.untilAge === null ? null : Math.min(Math.max(age, endAge), lastAge(event) + age - event.age),
});

export const setLastAge = (event: SavedEvent, last: number): Partial<SavedEvent> =>
  event.kind === 'break' ? { years: last - event.age + 1 } : { untilAge: last };

/** 起き方を変える。続くものは、まず5年間とする */
export function setTiming(event: SavedEvent, timing: EventTiming, endAge: number): Partial<SavedEvent> {
  if (timing === 'once') return { untilAge: null, repeatYears: null, monthly: false };
  if (timing === 'repeat') return { untilAge: null, repeatYears: event.repeatYears ?? 10, monthly: false };
  return { untilAge: Math.max(event.age, Math.min(endAge, event.age + 4)), repeatYears: null };
}

/** 種類を変える。年収に変えるときは、出費などの額を年収にしないよう、今の年収から始める */
export function setKind(event: SavedEvent, kind: SavedEvent['kind'], life: LifeConditions): Partial<SavedEvent> {
  if (kind === event.kind) return {};
  const isMoney = (k: SavedEvent['kind']) => k === 'expense' || k === 'income';
  if (isMoney(kind) && isMoney(event.kind)) return { kind };
  return {
    kind,
    amount: kind === 'job' ? (life.salary ?? 0) : 0,
    untilAge: null,
    repeatYears: null,
    monthly: false,
  };
}

/** 計算に足りない項目。これがあるうちは、結果を出さない */
export function requiredItems(life: LifeConditions): string[] {
  return [
    life.age === null ? '自分の年齢' : '',
    life.partner !== 'none' && life.partnerAge === null ? '配偶者の年齢' : '',
    life.salary === null ? '年収' : '',
  ].filter(Boolean);
}

/** ほかの画面と共通の条件。金額は円で、null は未入力 */
type SharedAssets = {
  deposit: number | null;
  cash: number | null;
  investment: number | null;
  returnPercent: number;
};

/** 空欄なので0円として計算している項目 */
export function blankItems(life: LifeConditions, shared: SharedAssets): string[] {
  const coupled = life.partner !== 'none';
  const items: [string, number | null, boolean?][] = [
    ['賞与', life.bonus],
    ['退職金', life.retirementBenefit],
    ['配偶者の年収', life.partnerSalary, coupled],
    ['今の生活費', life.livingCost],
    ['家賃', life.rent, life.home !== 'own'],
    ['ローンの返済', life.loanPayment, life.home === 'own'],
    ['ローンの返済の残り', life.loanYearsLeft || null, life.home === 'own' && !!life.loanPayment],
    ['配偶者のローンの返済', life.partnerLoanPayment, life.home === 'own' && loanTypeOf(life) === 'pair'],
    ['今の預金', shared.deposit],
    ['今の現金', shared.cash],
    ['今の投資額', shared.investment],
    ['65歳からの年金', life.pensionAmount, life.pensionFrom === 'manual'],
    ['生命保険の保険料', life.lifePremium],
    ['医療保険などの保険料', life.medicalPremium],
    ['自分の死亡保険金', life.selfDeathBenefit],
    ['配偶者の死亡保険金', life.partnerDeathBenefit, coupled],
  ];
  return items.flatMap(([label, value, used = true]) => (used && value === null ? [label] : []));
}

/** どちらかが亡くなった後の生活費の仮定。今に対する率 */
export const LIVING_AFTER_DEATH_PERCENT = 75;

export const UNNAMED_EVENT = '名前のないイベント';

function toEvent(event: SavedEvent): LifeEvent {
  const { kind, who, age, amount } = event;
  const base = { label: event.label || UNNAMED_EVENT, age };
  if (kind === 'break') return { ...base, kind, who, years: event.years };
  const timing = timingOf(event);
  const untilAge = timing === 'span' || event.untilAge !== null ? lastAge(event) : undefined;
  if (kind === 'job') return { ...base, kind, who, untilAge, salary: amount };
  return {
    ...base,
    kind,
    untilAge,
    repeatYears: event.repeatYears ?? undefined,
    amount: timing === 'span' && event.monthly ? amount * 12 : amount,
  };
}

/**
 * 保存した条件を、計算に使う形にする。必要な項目がなければ null
 * @param monthlyInvestment 毎月の積み立て（円）。未入力なら記録の平均
 */
export function toLifePlan(life: LifeConditions, shared: SharedAssets, monthlyInvestment: number): LifePlan | null {
  if (life.age === null || life.salary === null || requiredItems(life).length) return null;
  const { events, children: _count, child1: _1, child2: _2, child3: _3, ...rest } = life;
  const inMan = (yen: number | null) => (yen ?? 0) / 10000;
  return {
    ...rest,
    age: life.age,
    salary: life.salary,
    partnerAge: life.partnerAge ?? life.age,
    // 年齢を後から変えても、これからの予定が過去にならないようにする
    marriageAge: Math.max(life.age, life.marriageAge),
    buyAge: Math.max(life.age, life.buyAge),
    childAges: childAges(life),
    bonus: Math.min(life.salary, life.bonus ?? 0),
    retirementBenefit: life.retirementBenefit ?? 0,
    partnerSalary: life.partnerSalary ?? 0,
    livingCost: life.livingCost ?? 0,
    rent: life.rent ?? 0,
    loanPayment: life.loanPayment ?? 0,
    loanType: loanTypeOf(life),
    partnerLoanAmount: partnerLoanOf(life),
    partnerLoanYears: life.partnerLoanYears ?? life.loanYears,
    partnerLoanRatePercent: life.partnerLoanRatePercent ?? life.loanRatePercent,
    partnerLoanPayment: life.partnerLoanPayment ?? 0,
    pensionAmount: life.pensionAmount ?? 0,
    lifePremium: life.lifePremium ?? 0,
    medicalPremium: life.medicalPremium ?? 0,
    selfDeathBenefit: life.selfDeathBenefit ?? 0,
    partnerDeathBenefit: life.partnerDeathBenefit ?? 0,
    livingAfterDeathPercent: LIVING_AFTER_DEATH_PERCENT,
    deposit: inMan(shared.deposit),
    cash: inMan(shared.cash),
    investment: inMan(shared.investment),
    monthlyInvestment: inMan(monthlyInvestment),
    returnPercent: shared.returnPercent,
    events: events.filter((e) => e.who === 'self' || rest.partner !== 'none').map(toEvent),
  };
}
