import {
  BASIC_DEDUCTION,
  BASIC_DEDUCTION_TEMPORARY,
  DEPENDENT_DEDUCTIONS,
  DEPENDENT_INCOME_LIMIT,
  EMPLOYEE_PENSION,
  EMPLOYMENT_INSURANCE_RATE,
  FURUSATO,
  HEALTH_INSURANCE,
  HOUSING_LOAN_CREDIT,
  INCOME_TAX_BRACKETS,
  INCOME_TAX_SURCHARGE,
  INSURANCE_DEDUCTION,
  PENSION_DEDUCTION,
  RESIDENT_TAX,
  RETIREMENT_DEDUCTION,
  RULES,
  SALARY_DEDUCTION,
  SPOUSE_DEDUCTIONS,
  SPOUSE_DEDUCTION_SHARE,
  TEMPORARY_DEDUCTION_LAST_YEAR,
  bracketOf,
  monthlyValues,
  type Rules,
} from './rates';

// 金額の単位は万円

const sum = (values: number[]) => values.reduce((total, v) => total + v, 0);

/** 課税所得にかかる所得税。復興特別所得税などの上乗せは含まない */
function incomeTaxOn(taxable: number): number {
  const { rate, minus } = bracketOf(INCOME_TAX_BRACKETS, taxable);
  return Math.max(0, taxable * rate - minus);
}

export function salaryDeduction(salary: number, year: number): number {
  const { rate, plus } = bracketOf(SALARY_DEDUCTION.brackets, salary);
  const byRate = salary * rate + plus;
  const temporary = year <= TEMPORARY_DEDUCTION_LAST_YEAR;
  const amount =
    temporary && salary <= SALARY_DEDUCTION.temporaryMinimumUpTo
      ? SALARY_DEDUCTION.temporaryMinimum
      : Math.max(temporary ? SALARY_DEDUCTION.temporaryMinimum : SALARY_DEDUCTION.minimum, byRate);
  return Math.min(salary, amount);
}

export function pensionDeduction(pension: number, from65: boolean): number {
  const { rate, plus } = bracketOf(PENSION_DEDUCTION.brackets, pension);
  const minimum = from65 ? PENSION_DEDUCTION.minimumFrom65 : PENSION_DEDUCTION.minimumUnder65;
  return Math.min(pension, Math.max(minimum, pension * rate + plus));
}

function basicDeduction(totalIncome: number, year: number): number {
  const table = year <= TEMPORARY_DEDUCTION_LAST_YEAR ? BASIC_DEDUCTION_TEMPORARY : BASIC_DEDUCTION;
  return bracketOf<{ upTo: number; amount: number }>(table, totalIncome).amount;
}

type Deduction = { income: number; resident: number };
const NO_DEDUCTION: Deduction = { income: 0, resident: 0 };

function spouseDeduction(ownIncome: number, spouseIncome: number | undefined): Deduction {
  if (spouseIncome === undefined) return NO_DEDUCTION;
  const row = SPOUSE_DEDUCTIONS.find((r) => spouseIncome <= r.upTo);
  if (!row) return NO_DEDUCTION;
  const { share } = bracketOf<{ upTo: number; share: number }>(SPOUSE_DEDUCTION_SHARE, ownIncome);
  return { income: Math.ceil(row.income * share), resident: Math.ceil(row.resident * share) };
}

const dependentDeduction = (age: number) => DEPENDENT_DEDUCTIONS.find((r) => age >= r.from && age <= r.to);

/** 生命保険料控除。保険料は年額 */
export function insuranceDeduction(
  lifePremium: number,
  medicalPremium: number,
  hasChildUnder23: boolean,
  year: number,
): Deduction {
  const from = (table: (typeof INSURANCE_DEDUCTION)['income'], premium: number) => {
    const { rate, plus } = bracketOf(table, premium);
    return premium * rate + plus;
  };
  const { income, child, resident, childLastYear } = INSURANCE_DEDUCTION;
  return {
    income: from(hasChildUnder23 && year <= childLastYear ? child : income, lifePremium) + from(income, medicalPremium),
    resident: from(resident, lifePremium) + from(resident, medicalPremium),
  };
}

export type SocialInsurance = {
  health: number;
  /** 介護保険 */
  care: number;
  /** 子ども・子育て支援金 */
  childSupport: number;
  pension: number;
  employment: number;
};

const NO_SOCIAL: SocialInsurance = { health: 0, care: 0, childSupport: 0, pension: 0, employment: 0 };

/** 厚生年金の計算に使う年収。月ごとの上限で頭打ちになる */
export const pensionableSalary = (salary: number, year: number, rules: Rules = RULES) =>
  sum(monthlyValues(rules.pensionMonthlyCap, year).map((cap) => Math.min(salary / 12, cap)));

/** 会社員の社会保険料（年額）。賞与も12か月に割って計算する */
function socialInsurance(salary: number, age: number, year: number, rules: Rules): SocialInsurance {
  const monthly = salary / 12;
  const health = Math.min(monthly, HEALTH_INSURANCE.monthlyCap) * 12;
  const paysCare = age >= HEALTH_INSURANCE.careFrom && age < HEALTH_INSURANCE.careUntil;
  return {
    health: health * HEALTH_INSURANCE.rate,
    care: paysCare ? health * HEALTH_INSURANCE.careRate : 0,
    childSupport: health * HEALTH_INSURANCE.childSupportRate,
    pension: age < EMPLOYEE_PENSION.until ? pensionableSalary(salary, year, rules) * EMPLOYEE_PENSION.rate : 0,
    employment: salary * EMPLOYMENT_INSURANCE_RATE,
  };
}

export type TaxInput = {
  age: number;
  year: number;
  salary?: number;
  pension?: number;
  /** 配偶者の合計所得金額。配偶者がいなければ入れない */
  spouseIncome?: number;
  /** 扶養している子どもの年齢 */
  dependentAges?: number[];
  ideco?: number;
  /** 医療費控除など、そのほかの所得控除 */
  otherDeduction?: number;
  insurance?: Deduction;
  /** 住宅ローン控除の額。引ききれない分は切り捨てる */
  housingCredit?: number;
  /** 勤め先の社会保険に入らない（配偶者の扶養の中） */
  noSocialInsurance?: boolean;
  /** 勤め先以外で払う健康保険など */
  otherSocial?: number;
};

export type TaxResult = {
  /** 手取り */
  net: number;
  social: number;
  /** 社会保険の内訳。otherSocial は含まない */
  socialParts: SocialInsurance;
  /** 所得税（復興特別所得税などを含む） */
  income: number;
  /** 住民税 */
  resident: number;
  /** 住民税のうち、均等割を除いた額 */
  residentLevy: number;
  /** 合計所得金額 */
  totalIncome: number;
  salaryDeduction: number;
  basicDeduction: number;
  spouseDeduction: number;
  dependentDeduction: number;
  insuranceDeduction: number;
  /** 所得税の課税所得と、その税率 */
  taxable: number;
  rate: number;
  /** 実際に引けた住宅ローン控除 */
  housingCredit: number;
};

/** 1年分の手取りと税。住民税は前の年ではなく、その年の収入で計算する */
export function calculateTax(input: TaxInput, rules: Rules = RULES): TaxResult {
  const { age, year, salary = 0, pension = 0, spouseIncome, dependentAges = [] } = input;

  const socialParts = input.noSocialInsurance || !salary ? NO_SOCIAL : socialInsurance(salary, age, year, rules);
  const social = sum(Object.values(socialParts)) + (input.otherSocial ?? 0);

  const fromSalary = salaryDeduction(salary, year);
  const totalIncome = salary - fromSalary + pension - pensionDeduction(pension, age >= 65);

  const basic = basicDeduction(totalIncome, year);
  const spouse = spouseDeduction(totalIncome, spouseIncome);
  const dependents = dependentAges.map(dependentDeduction);
  const dependentIncome = sum(dependents.map((d) => d?.income ?? 0));
  const dependentResident = sum(dependents.map((d) => d?.resident ?? 0));
  const insurance = input.insurance ?? NO_DEDUCTION;
  const common = social + (input.ideco ?? 0) + (input.otherDeduction ?? 0);

  const taxable = Math.max(0, totalIncome - common - basic - spouse.income - dependentIncome - insurance.income);
  const residentTaxable = Math.max(
    0,
    totalIncome - common - RESIDENT_TAX.basicDeduction - spouse.resident - dependentResident - insurance.resident,
  );

  const family = dependentAges.length + (spouseIncome !== undefined && spouseIncome <= DEPENDENT_INCOME_LIMIT ? 1 : 0);
  const exemptUpTo = family
    ? RESIDENT_TAX.exemptPerPerson * (family + 1) + RESIDENT_TAX.exemptFamilyExtra
    : RESIDENT_TAX.exemptAlone;
  const residentExempt = totalIncome <= exemptUpTo;

  const { adjustment } = RESIDENT_TAX;
  const gap =
    adjustment.basicGap + (spouse.income ? adjustment.spouseGap : 0) + sum(dependents.map((d) => d?.gap ?? 0));
  const adjustmentCredit =
    residentTaxable <= adjustment.incomeBorder
      ? Math.min(gap, residentTaxable) * adjustment.rate
      : Math.max(adjustment.minimum, (gap - (residentTaxable - adjustment.incomeBorder)) * adjustment.rate);

  const incomeTaxBefore = incomeTaxOn(taxable);
  const levyBefore = residentExempt ? 0 : Math.max(0, residentTaxable * RESIDENT_TAX.rate - adjustmentCredit);

  // 住宅ローン控除は所得税から引き、残りを住民税から引く
  const credit = input.housingCredit ?? 0;
  const fromIncomeTax = Math.min(credit, incomeTaxBefore);
  const fromResidentTax = Math.min(
    credit - fromIncomeTax,
    levyBefore,
    taxable * HOUSING_LOAN_CREDIT.residentRate,
    HOUSING_LOAN_CREDIT.residentMax,
  );

  const income = (incomeTaxBefore - fromIncomeTax) * (1 + INCOME_TAX_SURCHARGE);
  const residentLevy = levyBefore - fromResidentTax;
  const resident = residentExempt ? 0 : residentLevy + RESIDENT_TAX.flat;

  return {
    net: salary + pension - social - income - resident,
    social,
    socialParts,
    income,
    resident,
    residentLevy,
    totalIncome,
    salaryDeduction: fromSalary,
    basicDeduction: basic,
    spouseDeduction: spouse.income,
    dependentDeduction: dependentIncome,
    insuranceDeduction: insurance.income,
    taxable,
    rate: taxable ? bracketOf(INCOME_TAX_BRACKETS, taxable).rate : 0,
    housingCredit: fromIncomeTax + fromResidentTax,
  };
}

/** 退職金にかかる所得税と住民税 */
export function retirementTax(amount: number, years: number): number {
  const { minimum, perYear, longServiceFrom, perYearAfter, taxableShare } = RETIREMENT_DEDUCTION;
  const deduction = Math.max(
    minimum,
    Math.min(years, longServiceFrom) * perYear + Math.max(0, years - longServiceFrom) * perYearAfter,
  );
  const taxable = Math.max(0, amount - deduction) * taxableShare;
  return incomeTaxOn(taxable) * (1 + INCOME_TAX_SURCHARGE) + taxable * RESIDENT_TAX.rate;
}

/** ふるさと納税で、自己負担が2,000円で済む寄付の目安。0.1万円未満は切り捨て */
export function furusatoLimit({ residentLevy, rate }: Pick<TaxResult, 'residentLevy' | 'rate'>): number {
  if (residentLevy <= 0) return 0;
  const returned = 1 - RESIDENT_TAX.rate - rate * (1 + INCOME_TAX_SURCHARGE);
  return Math.floor(((residentLevy * FURUSATO.residentShare) / returned + FURUSATO.ownCost) * 10) / 10;
}
