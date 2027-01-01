import { leaveInYear } from './leave';
import type { LifePlan, LifeYear } from './lifePlan';
import { CHILDCARE_BENEFIT, DEPENDENT_SALARY_LIMIT, FIRST_YEAR } from './rates';
import { calculateTax, furusatoLimit, insuranceDeduction, salaryDeduction, type TaxResult } from './tax';

// 「手取り」の画面に出す数字。金額の単位は万円

const RAISE_EXAMPLE = 50;

export type CurrentTax = TaxResult & {
  /** 年収が50万円増えたときに、手取りで増える額 */
  moreNet: number;
  /** ふるさと納税の上限の目安 */
  furusato: number;
  /** iDeCoで減る所得税と住民税 */
  idecoSaving: number;
};

/** 今の年収での、1年の手取りと税 */
export function currentTax(plan: LifePlan): CurrentTax {
  const dependentAges = plan.childAges.filter((age) => age >= 0 && age < 23);
  const run = (change: { salary?: number; ideco?: number } = {}) =>
    calculateTax({
      age: plan.age,
      year: FIRST_YEAR,
      salary: plan.salary,
      spouseIncome:
        plan.partner === 'married' ? plan.partnerSalary - salaryDeduction(plan.partnerSalary, FIRST_YEAR) : undefined,
      dependentAges,
      ideco: plan.ideco * 12,
      otherDeduction: plan.otherDeduction,
      insurance: insuranceDeduction(
        plan.lifePremium * 12,
        plan.medicalPremium * 12,
        dependentAges.length > 0,
        FIRST_YEAR,
      ),
      ...change,
    });
  const now = run();
  const withoutIdeco = run({ ideco: 0 });
  return {
    ...now,
    moreNet: run({ salary: plan.salary + RAISE_EXAMPLE }).net - now.net,
    furusato: furusatoLimit(now),
    idecoSaving: withoutIdeco.income + withoutIdeco.resident - now.income - now.resident,
  };
}

export type BirthSummary = {
  /** 出産で休む年 */
  year: LifeYear;
  people: { who: 'self' | 'partner'; leaveMonths: number; maternity: number; childcare: number }[];
  /** 世帯の給料と給付。出産の前の年（なければ null）から4年分 */
  household: (number | null)[];
};

/** 最初の出産での、産休と育休の給付。休む予定がなければ null */
export function birthSummary(plan: LifePlan, years: LifeYear[]): BirthSummary | null {
  const year = years.find((y) => y.self.off > 0 || y.partner.off > 0);
  if (!year) return null;
  const coupled = plan.partner === 'married' || (plan.partner === 'planned' && year.age >= plan.marriageAge);

  const person = (who: 'self' | 'partner') => {
    const self = who === 'self';
    const [own, other] = self ? [year.self, year.partner] : [year.partner, year.self];
    const givesBirth = plan.birthParent === who;
    const leaveMonths = self ? plan.selfLeaveMonths : plan.partnerLeaveMonths;
    const otherLeave = self ? plan.partnerLeaveMonths : plan.selfLeaveMonths;
    const works = self
      ? own.fullSalary > 0 && (coupled || givesBirth)
      : coupled && own.fullSalary >= DEPENDENT_SALARY_LIMIT;
    if (!works) return [];
    const bonusShare = self && plan.salary ? Math.min(1, plan.bonus / plan.salary) : 0;
    const leaves = [0, 1, 2].map((after) =>
      leaveInYear(
        {
          monthlyPay: (own.fullSalary * (1 - bonusShare)) / 12,
          leaveMonths,
          givesBirth,
          bothTakeLeave: !givesBirth || otherLeave >= CHILDCARE_BENEFIT.bothMinimumMonths || !other.fullSalary,
        },
        after,
      ),
    );
    const maternity = leaves.reduce((sum, l) => sum + l.maternity, 0);
    const childcare = leaves.reduce((sum, l) => sum + l.childcare, 0);
    return maternity + childcare > 0 ? [{ who, leaveMonths, maternity, childcare }] : [];
  };

  return {
    year,
    people: [...person('self'), ...person('partner')],
    household: [-1, 0, 1, 2].map((offset) => {
      const y = years[year.index + offset];
      return y ? y.wages + y.maternity + y.childcare : null;
    }),
  };
}
