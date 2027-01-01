import type { LifeEvent, LifePlan, Risk } from '../lifePlan';
import { RULES, type Rules } from '../rates';

import cases from './lifeplan-cases.json';

// デザインの見本（lifeplan-cases.json）を、アプリの条件の形に直す。テスト専用

type SampleEvent = { k: string; l: string; at: number; v?: number; n?: number; every?: number };
export type SampleInput = Omit<typeof cases.INIT, 'events'> & { events: SampleEvent[] };

/** 見本を作ったときの制度の数字。決まっている改正（RULES の2行目以降）を入れない */
export const SAMPLE_RULES: Rules = {
  pensionMonthlyCap: RULES.pensionMonthlyCap.slice(0, 1),
  survivorChild: RULES.survivorChild.slice(0, 1),
};

const person = (key: string) => (key === 'me' ? 'self' : 'partner');

function toEvent({ k, l, at, v = 0, n = 0, every }: SampleEvent): LifeEvent {
  const base = { label: l, age: at, untilAge: undefined, repeatYears: every };
  if (k === 'job') return { ...base, kind: 'job', who: 'self', salary: v };
  if (k === 'rest') return { ...base, kind: 'break', who: 'self', years: n };
  return { ...base, kind: k === 'in' ? 'income' : 'expense', amount: v };
}

export function toLifePlan(s: SampleInput): LifePlan {
  return {
    age: s.age,
    endAge: s.end,
    partner: s.spouse === 'y' ? 'married' : s.spouse === 'p' ? 'planned' : 'none',
    partnerAge: s.age2,
    marriageAge: s.marryAt,
    marriageCost: s.marryCost,
    marriageLivingCost: s.marryLive,
    childAges: [s.kid1, s.kid2, s.kid3].slice(0, s.kids),
    birthParent: person(s.birthBy),
    selfLeaveMonths: s.leave1,
    partnerLeaveMonths: s.leave2,
    shortTimeBy: s.shortBy === 'n' ? 'none' : person(s.shortBy),
    shortTimeUntilAge: s.shortTo,
    shortTimePayPercent: s.shortPct,
    birthCost: s.birthCost,
    childLivingCost: s.kidLive,
    salary: s.pay,
    bonus: s.bonusY,
    raisePercent: s.raise,
    retireAge: s.retire,
    payFrom60Percent: s.re,
    retirementBenefit: s.bonus,
    partnerSalary: s.pay2,
    partnerRetireAge: s.retire2,
    ideco: s.ideco,
    idecoBalance: s.idecoNow,
    otherDeduction: s.other,
    livingCost: s.live,
    livingAfterRetirePercent: s.oldLive,
    yearlyExtra: s.trip,
    home: s.home === 'plan' ? 'planToBuy' : s.home === 'own' ? 'own' : 'rent',
    rent: s.rent,
    loanPayment: s.loanPay,
    loanYearsLeft: s.loanLeft,
    buyAge: s.buyAt,
    housePrice: s.price,
    downPayment: s.down,
    loanYears: s.loanYears,
    loanRatePercent: s.loanRate,
    housingCreditCap: s.creditMax,
    homeUpkeep: s.keep,
    loanInsured: s.danshin === 'y',
    loanType: 'single',
    loanInsuredTogether: false,
    loanSelfSharePercent: 50,
    partnerLoanAmount: Math.max(0, s.price - s.down) / 2,
    partnerLoanYears: s.loanYears,
    partnerLoanRatePercent: s.loanRate,
    partnerLoanPayment: 0,
    partnerLoanYearsLeft: 0,
    schooling: s.course === 'p' ? 'public' : s.course === 'h' ? 'privateFromHigh' : 'privateFromJunior',
    university: s.univ === 'k' ? 'national' : s.univ === 's' ? 'private' : 'none',
    studentAllowance: s.send,
    deposit: s.bank,
    cash: s.hand,
    investment: s.inv,
    monthlyInvestment: s.tsumi,
    account: s.acc === 'nisa' ? 'nisa' : 'taxable',
    returnPercent: s.r,
    depositRatePercent: s.dep,
    pensionFrom: s.penMode === 'auto' ? 'salary' : 'manual',
    pensionAmount: s.penYear,
    pensionStartAge: s.penAt,
    pensionLevelPercent: s.level,
    lifePremium: s.insLife,
    medicalPremium: s.insMed,
    insuredUntilAge: s.insTo,
    selfDeathBenefit: s.cover1,
    partnerDeathBenefit: s.cover2,
    disabilityBenefit: s.sickIns,
    livingAfterDeathPercent: s.survLive,
    careCost: s.careCost,
    inflationPercent: s.infl,
    events: s.events.map(toEvent),
  };
}

export function toRisk(risk: { who: string; at: number; years?: number }): Risk {
  if (risk.who === 'sick') return { kind: 'sickness', age: risk.at, years: risk.years ?? 1 };
  return { kind: risk.who === 'me' ? 'selfDeath' : 'partnerDeath', age: risk.at };
}

export const SAMPLE: SampleInput = cases.INIT;
export const samplePlan = (change: Partial<SampleInput> = {}) => toLifePlan({ ...SAMPLE, ...change });
export { cases };
