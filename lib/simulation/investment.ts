import { compound, monthlyRate } from './assets';

// 資産運用の試算。金額の単位は円

const PATHS = 400;
export const MAX_YEARS = 30;
const MAX_MONTHS = MAX_YEARS * 12;
/** 乱数の種。変えると「うまくいった場合」などの数字がすべて変わる */
const SEED = 20270101;

/** 種を決めた乱数（mulberry32）。0以上1未満 */
function seededRandom(seed: number): () => number {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

let noiseCache: Float64Array | null = null;

/** 月ごとの値動き（標準正規分布）。後ろ半分は前半の符号を逆にして、偏りをなくす */
function noise(): Float64Array {
  if (noiseCache) return noiseCache;
  const random = seededRandom(SEED);
  const values = new Float64Array(PATHS * MAX_MONTHS);
  const half = values.length / 2;
  for (let i = 0; i < half; i++) {
    values[i] = Math.sqrt(-2 * Math.log(1 - random())) * Math.cos(2 * Math.PI * random());
    values[i + half] = -values[i];
  }
  noiseCache = values;
  return values;
}

export type InvestmentPlan = {
  start: number;
  /** 毎月の積み立て。取り崩すときはマイナス */
  monthly: number;
  /** 1〜30年 */
  years: number;
  /** 利回り（年率、%） */
  annualReturn: number;
  /** 1年の値動きの幅（%） */
  volatility: number;
};

export type InvestmentForecast = {
  /** 想定どおりの場合。添字は年で、0は今 */
  middle: number[];
  /** 10回に1回はこれより悪くなる境目 */
  low: number[];
  /** 10回に1回はこれより良くなる境目 */
  high: number[];
  /** 入れたお金の合計 */
  paidIn: number[];
  /** 400通りの、最後の年の額 */
  finals: number[];
};

/** 値動きを変えた400通りで、年ごとの額を試算する。同じ条件なら結果は毎回同じ */
export function simulateInvestment(plan: InvestmentPlan): InvestmentForecast {
  const { start, monthly } = plan;
  const years = Math.min(MAX_YEARS, Math.max(1, Math.round(plan.years) || 1));
  const drift = Math.log(1 + plan.annualReturn / 100) / 12;
  const spread = plan.volatility / 100 / Math.sqrt(12);
  const moves = noise();

  /** 一度使い切ったら、積み立てがない限り0のまま */
  const next = (value: number, growth: number) =>
    value > 0 || monthly > 0 ? Math.max(0, value * Math.exp(growth) + monthly) : 0;

  const byYear = Array.from({ length: years + 1 }, () => new Float64Array(PATHS));
  for (let path = 0; path < PATHS; path++) {
    let value = start;
    byYear[0][path] = value;
    for (let month = 1; month <= years * 12; month++) {
      value = next(value, drift + spread * moves[path * MAX_MONTHS + month - 1]);
      if (month % 12 === 0) byYear[month / 12][path] = value;
    }
  }

  const middle = [start];
  let value = start;
  for (let month = 1; month <= years * 12; month++) {
    value = next(value, drift);
    if (month % 12 === 0) middle.push(value);
  }

  const finals = Array.from(byYear[years]);
  byYear.forEach((values) => values.sort());
  return {
    middle,
    low: byYear.map((values) => values[Math.floor(PATHS * 0.1)]),
    high: byYear.map((values) => values[Math.floor(PATHS * 0.9)]),
    paidIn: middle.map((_, year) => start + monthly * 12 * year),
    finals,
  };
}

/** 400通りのうち条件に合うものを、100回中の回数に直す */
export const timesIn100 = (finals: number[], matches: (value: number) => boolean) =>
  Math.round((finals.filter(matches).length / finals.length) * 100);

/** 目標額に届くのに必要な毎月の積み立て。1,000円単位に切り上げる */
export function monthlyForGoal(goal: number, start: number, years: number, annualReturn: number): number {
  const growth = compound(annualReturn, Math.max(1, years * 12));
  return Math.max(0, Math.ceil((goal - start * growth.principal) / growth.monthly / 1000) * 1000);
}

/** 毎月使っていくと何か月もつか。30年（360か月）で打ち切る */
export function monthsUntilEmpty(start: number, monthlyUse: number, annualReturn: number): number {
  const rate = monthlyRate(annualReturn);
  let value = start;
  let months = 0;
  while (months < MAX_MONTHS) {
    value = value * (1 + rate) - monthlyUse;
    if (!(value > 0)) break;
    months++;
  }
  return months;
}
