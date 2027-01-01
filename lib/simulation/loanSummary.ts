import {
  housingLoans,
  simulateLifePlan,
  type LifePlan,
  type LifeYear,
  type Loan,
  type LoanType,
  type Person,
} from './lifePlan';

// 「住宅ローン」のカードに出す数字。金額の単位は万円で、そのときの金額

const PEOPLE: readonly Person[] = ['self', 'partner'];
const sum = (values: number[]) => values.reduce((total, v) => total + v, 0);

type PerPerson = Record<Person, number>;

/** 実際に引けた住宅ローン控除の、13年間の合計 */
const totalCredit = (years: LifeYear[]): PerPerson => ({
  self: sum(years.map((y) => y.housingCredit.self * y.priceLevel)),
  partner: sum(years.map((y) => y.housingCredit.partner * y.priceLevel)),
});

/** 亡くなったときに、なくならないローン。借りた額で数える */
const leftAfterDeath = (loans: Loan[]): PerPerson => {
  const left = (who: Person) => sum(loans.filter((loan) => !loan.clearedBy[who]).map((loan) => loan.amount));
  return { self: left('self'), partner: left('partner') };
};

export type LoanSummary = {
  loans: {
    /** 返す人。2人で返すときは both */
    payer: Person | 'both';
    amount: number;
    monthlyPayment: number;
    interest: number;
    /** 買う年の、返す人の年収に対する年間の返済の割合。年収がなければ null */
    incomeShare: number | null;
  }[];
  credit: PerPerson;
  left: PerPerson;
};

/** これから買う家のローン。借りないとき、見る年齢までに買わないときは null */
export function loanSummary(plan: LifePlan, years: LifeYear[]): LoanSummary | null {
  const year = plan.home === 'planToBuy' ? years.find((y) => y.age === plan.buyAge) : undefined;
  const loans = housingLoans(plan);
  if (!year || !loans.length) return null;

  const together = plan.loanType === 'jointDebt' || plan.loanType === 'jointGuarantee';
  return {
    loans: loans.map((loan) => {
      const payers = together ? PEOPLE : [loan.owner];
      const income = sum(payers.map((who) => year[who].fullSalary)) * year.priceLevel;
      return {
        payer: together ? 'both' : loan.owner,
        amount: loan.amount,
        monthlyPayment: loan.yearlyPayment / 12,
        interest: loan.yearlyPayment * loan.years - loan.amount,
        incomeShare: income > 0 ? loan.yearlyPayment / income : null,
      };
    }),
    credit: totalCredit(years),
    left: leftAfterDeath(loans),
  };
}

const LOAN_TYPES: readonly LoanType[] = ['single', 'pair', 'jointDebt', 'jointGuarantee'];

/** 借り方だけを変えたときの、控除の合計と、亡くなったときに残るローン */
export const compareLoanTypes = (plan: LifePlan) =>
  LOAN_TYPES.map((type) => {
    const changed = { ...plan, loanType: type };
    const credit = totalCredit(simulateLifePlan(changed));
    return { type, credit: credit.self + credit.partner, left: leftAfterDeath(housingLoans(changed)) };
  });
