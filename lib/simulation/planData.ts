import {
  choiceField,
  isRecord,
  numberField,
  readFields,
  textField,
  type ValuesOf,
} from './fields';
import { MAX_YEARS } from './investment';
import { LIFE_FIELDS, type LifeConditions } from './lifeData';

/**
 * 保存する条件の形の版。項目の意味や単位を変えたら上げ、readPlanData で前の版を直す。
 * 項目を足すだけなら上げなくてよい（ない項目は初期値になる）
 */
export const PLAN_VERSION = 1;

/** 入力できる額の上限（円） */
export const MAX_YEN = 9_999_999_999;

const yen = <T extends number | null>(initial: T, min = 0) => numberField(initial, min, MAX_YEN);

/** 3つの画面で共通の条件。金額は円 */
const SHARED_FIELDS = {
  /** 今の預金、現金、投資額。null は未入力 */
  deposit: yen(null),
  cash: yen(null),
  investment: yen(null),
  /** 毎月の貯金（投資を除く）と積み立て。null なら、記録の平均を使う */
  monthlySaving: yen(null, -MAX_YEN),
  monthlyInvestment: yen(null),
  /** 投資の利回り（年率、%）。仮の数字 */
  returnPercent: numberField(3, 0, 10),
};

/** 家計全体 */
const HOUSEHOLD_FIELDS = {
  /** 支出を減らすカテゴリ。null なら、画面で最初に出るカテゴリ */
  cutCategoryId: textField(64),
  cutAmount: yen(0),
  cutTo: choiceField('investment', ['saving', 'investment']),
};

/** 資産運用。目標などの額は仮の数字 */
const INVESTING_FIELDS = {
  years: numberField(20, 1, MAX_YEARS),
  /** 1年の値動きの幅（%） */
  volatility: choiceField(10, [5, 10, 18]),
  goal: yen(20_000_000),
  drawdownStart: yen(20_000_000),
  drawdownMonthly: yen(80_000),
};

export type PlanData = {
  version: typeof PLAN_VERSION;
  shared: ValuesOf<typeof SHARED_FIELDS>;
  household: ValuesOf<typeof HOUSEHOLD_FIELDS>;
  investing: ValuesOf<typeof INVESTING_FIELDS>;
  life: LifeConditions;
};

/** この画面より新しいアプリで保存された条件。上書きすると、知らない項目が消える */
export class NewerPlanError extends Error {
  constructor() {
    super('新しいアプリで保存された条件です。画面を再読み込みしてください。');
  }
}

/** データベースから読んだ条件を、画面で使える形にする */
export function readPlanData(value: unknown): PlanData {
  const source = isRecord(value) ? value : {};
  if (typeof source.version === 'number' && source.version > PLAN_VERSION) throw new NewerPlanError();
  return {
    // 知らない画面の条件も、消さずに残す
    ...source,
    version: PLAN_VERSION,
    shared: readFields(SHARED_FIELDS, source.shared),
    household: readFields(HOUSEHOLD_FIELDS, source.household),
    investing: readFields(INVESTING_FIELDS, source.investing),
    life: readFields(LIFE_FIELDS, source.life),
  };
}

export const EMPTY_PLAN = readPlanData({});

/** 中身が同じか。データベースから戻ると項目の順番が変わるので、順番は見ない */
export function isSameData(a: unknown, b: unknown): boolean {
  if (Object.is(a, b)) return true;
  if (typeof a !== 'object' || typeof b !== 'object' || !a || !b) return false;
  if (Array.isArray(a) !== Array.isArray(b)) return false;
  const [x, y] = [a, b] as Record<string, unknown>[];
  const keys = Object.keys(x);
  return keys.length === Object.keys(y).length && keys.every((key) => key in y && isSameData(x[key], y[key]));
}
