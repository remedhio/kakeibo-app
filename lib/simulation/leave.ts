import { CHILDCARE_BENEFIT, HEALTH_ALLOWANCE, HEALTH_INSURANCE } from './rates';

const DAYS_PER_MONTH = 30;
const MATERNITY_MONTHS =
  (HEALTH_ALLOWANCE.maternityDaysBefore + HEALTH_ALLOWANCE.maternityDaysAfter) / DAYS_PER_MONTH;

export type LeaveInput = {
  /** 賞与を除いた月給（万円） */
  monthlyPay: number;
  /** 育休の長さ（月）。産休は含まない */
  leaveMonths: number;
  /** 出産する人か。産休と出産手当金が付く */
  givesBirth: boolean;
  /** 夫婦とも14日以上休むときの上乗せがあるか */
  bothTakeLeave: boolean;
};

export type LeaveYear = {
  /** その年のうち休んでいる割合。0〜1 */
  off: number;
  /** 出産手当金（万円） */
  maternity: number;
  /** 育児休業などの給付（万円） */
  childcare: number;
};

/**
 * 産休・育休で休む期間と給付を、1年分ずつ返す。
 * 出産はその年の初めにあったものとし、産休の98日は出産の年にまとめて数える
 * @param yearsAfterBirth 出産の年が0
 */
export function leaveInYear(input: LeaveInput, yearsAfterBirth: number): LeaveYear {
  const { monthlyPay, leaveMonths, givesBirth, bothTakeLeave } = input;
  const b = CHILDCARE_BENEFIT;
  const birthYear = yearsAfterBirth === 0;
  const maternityMonths = givesBirth ? MATERNITY_MONTHS : 0;

  // 育休の始まりから数えた、この年の範囲（月）
  const clampToLeave = (month: number) => Math.min(leaveMonths, Math.max(0, month));
  const start = clampToLeave(12 * yearsAfterBirth - maternityMonths);
  const end = clampToLeave(12 * (yearsAfterBirth + 1) - maternityMonths);
  const monthsWithin = (from: number, to: number) => Math.max(0, Math.min(end, to) - Math.max(start, from));

  // 給付は子どもが1歳になるまで。出産する人の育休は、産後の56日が過ぎてから始まる
  const paidUntil = Math.min(
    leaveMonths,
    b.untilMonths - (givesBirth ? HEALTH_ALLOWANCE.maternityDaysAfter / DAYS_PER_MONTH : 0),
  );
  const firstPart = monthsWithin(0, Math.min(b.firstMonths, paidUntil)) * Math.min(monthlyPay * b.firstRate, b.firstCap);
  const laterPart = monthsWithin(b.firstMonths, paidUntil) * Math.min(monthlyPay * b.laterRate, b.laterCap);
  const bonus =
    bothTakeLeave && birthYear && leaveMonths >= b.bothMinimumMonths
      ? Math.min((monthlyPay * b.bothRate * b.bothDays) / DAYS_PER_MONTH, b.bothCap) *
        Math.min(1, (leaveMonths * DAYS_PER_MONTH) / b.bothDays)
      : 0;

  const maternity =
    givesBirth && birthYear
      ? Math.min(monthlyPay, HEALTH_INSURANCE.monthlyCap) * HEALTH_ALLOWANCE.rate * MATERNITY_MONTHS
      : 0;

  return {
    off: ((birthYear ? maternityMonths : 0) + end - start) / 12,
    maternity,
    childcare: firstPart + laterPart + bonus,
  };
}
