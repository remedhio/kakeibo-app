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
import type { LifeEvent, LifePlan } from './lifePlan';

// ライフプランの、保存する条件。金額の単位は万円。
// 本人の年齢、年収、資産、毎月の支出は空欄（null）から始め、計算では0とみなす。
// 制度や世の中の数字と、これから起きることの金額には、仮の数字を入れておく

export const AGE_RANGE = { min: 18, max: 80 } as const;
/** 入力できる額の上限（万円） */
export const MAX_MAN = 99_999;
const MAX_EVENTS = 30;
export const MAX_CHILDREN = 3;

const man = <T extends number | null>(initial: T) => numberField(initial, 0, MAX_MAN);
const age = (initial: number) => integerField(initial, 0, 120);
const percent = (initial: number, min: number, max: number) => numberField(initial, min, max);

/**
 * 画面で足すライフイベント。amount は、出ていくお金、入ってくるお金、転職なら新しい年収
 */
const EVENT_FIELDS = {
  id: textField(64),
  kind: choiceField('expense', ['expense', 'income', 'job', 'break']),
  label: textField(30),
  age: age(0),
  amount: man(0),
  /** 休む年数 */
  years: integerField(1, 1, 10),
  /** くり返す間隔。くり返さなければ null */
  repeatYears: integerField(null, 2, 30),
};

export type SavedEvent = ValuesOf<typeof EVENT_FIELDS> & { id: string; label: string };

function readEvent(value: unknown): SavedEvent | null {
  if (!isRecord(value)) return null;
  const event = readFields(EVENT_FIELDS, value);
  return event.id && event.label && event.age ? { ...event, id: event.id, label: event.label } : null;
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
  { kind: 'expense', label: 'そのほかの出費', amount: 100 },
];

export const canAddEvent = (events: SavedEvent[]) => events.length < MAX_EVENTS;

/** 5年後に起きるものとして足す */
export function newEvent(preset: EventPreset, id: string, life: LifeConditions): SavedEvent {
  return {
    id,
    age: Math.min(life.endAge, (life.age ?? 30) + 5),
    amount: 0,
    years: 1,
    repeatYears: null,
    ...preset,
  };
}

export const childAges = (life: LifeConditions) => [life.child1, life.child2, life.child3].slice(0, life.children);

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

const toEvent = ({ kind, label, age, amount, years, repeatYears }: SavedEvent): LifeEvent => {
  const base = { label, age, repeatYears: repeatYears ?? undefined };
  if (kind === 'job') return { ...base, kind, salary: amount };
  if (kind === 'break') return { ...base, kind, years };
  return { ...base, kind, amount };
};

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
    events: events.map(toEvent),
  };
}
