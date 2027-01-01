import { leaveInYear } from './leave';
import {
  BIRTH_LUMP_SUM,
  CAPITAL_GAINS_TAX_RATE,
  CHILDCARE_BENEFIT,
  CHILD_ALLOWANCE,
  DEPENDENT_SALARY_LIMIT,
  FIRST_YEAR,
  HEALTH_ALLOWANCE,
  HEALTH_INSURANCE,
  HOUSE_PURCHASE_COST_RATE,
  HOUSING_LOAN_CREDIT,
  NISA,
  OLD_AGE_PENSION,
  RULES,
  SCHOOL_COST,
  SOCIAL_AFTER_WORK,
  SURVIVOR_PENSION,
  UNIVERSITY_COST,
  monthlyValues,
  type Rules,
} from './rates';
import {
  calculateTax,
  insuranceDeduction,
  pensionDeduction,
  pensionableSalary,
  retirementTax,
  salaryDeduction,
} from './tax';

// ライフプランの試算。金額の単位は万円。
// 1年ごとに計算し、内部はすべて「今の価値」（物価上昇分を割り引いた額）で持つ。

export type Person = 'self' | 'partner';

type EventBase = {
  label: string;
  /** 始まる年の、自分の年齢 */
  age: number;
  /** 最後の年の、自分の年齢。なければ、その年だけ（repeatYears があれば74歳まで） */
  untilAge?: number;
  /** この年数ごとにくり返す。なければ、untilAge まで毎年 */
  repeatYears?: number;
};

export type LifeEvent = EventBase &
  (
    /** amount は、起きる年ごとの額 */
    | { kind: 'expense' | 'income'; amount: number }
    /** 年収が変わる。untilAge があれば、その後は前の年収に戻る */
    | { kind: 'job'; who: Person; salary: number }
    /** 仕事を休む。その間の収入は0 */
    | { kind: 'break'; who: Person; years: number }
  );

/** 住宅ローンの借り方。連帯保証は、配偶者の収入も合わせて審査を受け、自分だけが借りる */
export type LoanType = 'single' | 'pair' | 'jointDebt' | 'jointGuarantee';

/** 試算の条件。率は % で持つ（3 = 3%） */
export type LifePlan = {
  // 家族
  age: number;
  /** 何歳まで見るか */
  endAge: number;
  partner: 'none' | 'married' | 'planned';
  /** 今の年齢 */
  partnerAge: number;
  /** partner が planned のとき、結婚する自分の年齢 */
  marriageAge: number;
  marriageCost: number;
  /** 結婚で増える生活費（月） */
  marriageLivingCost: number;
  /** 子どもの今の年齢。マイナスは、その年数の後に生まれる予定 */
  childAges: number[];

  // 産休と育休。childAges に0以下がいるときだけ使う
  birthParent: Person;
  selfLeaveMonths: number;
  partnerLeaveMonths: number;
  shortTimeBy: 'none' | Person;
  /** 子どもがこの年齢になるまで時短で働く */
  shortTimeUntilAge: number;
  shortTimePayPercent: number;
  birthCost: number;
  /** 子ども1人の生活費（月）。今いる子どもの分は livingCost に入っている */
  childLivingCost: number;

  // 収入
  /** 年収。賞与を含む */
  salary: number;
  /** 年収のうち賞与 */
  bonus: number;
  /** 昇給。60歳まで */
  raisePercent: number;
  retireAge: number;
  /** 60歳からの給料。それまでに対する率 */
  payFrom60Percent: number;
  retirementBenefit: number;
  partnerSalary: number;
  partnerRetireAge: number;

  // 控除
  /** iDeCoの掛金（月） */
  ideco: number;
  idecoBalance: number;
  otherDeduction: number;

  // 生活費
  /** 月。住まい、教育、保険を除く */
  livingCost: number;
  livingAfterRetirePercent: number;
  /** 旅行などの特別な支出（年） */
  yearlyExtra: number;

  // 住まい
  home: 'rent' | 'own' | 'planToBuy';
  /** 月 */
  rent: number;
  /** 今のローンの返済（月）と、残りの年数 */
  loanPayment: number;
  loanYearsLeft: number;
  buyAge: number;
  housePrice: number;
  downPayment: number;
  loanYears: number;
  loanRatePercent: number;
  /** 住宅ローン控除の上限（年） */
  housingCreditCap: number;
  /** 税金や修理など（月） */
  homeUpkeep: number;
  loanType: LoanType;
  /** 団体信用生命保険に入る。借りた人が亡くなると、ローンがなくなる */
  loanInsured: boolean;
  /** ペアローンと連帯債務で、どちらが亡くなっても全部なくなる（連生の団信） */
  loanInsuredTogether: boolean;
  /** 連帯債務で、自分が負担する割合 */
  loanSelfSharePercent: number;
  // ペアローンで、配偶者が借りる分。自分の分は残り
  partnerLoanAmount: number;
  partnerLoanYears: number;
  partnerLoanRatePercent: number;
  /** 今のペアローンの、配偶者の返済（月）と残りの年数 */
  partnerLoanPayment: number;
  partnerLoanYearsLeft: number;

  // 教育
  schooling: 'public' | 'privateFromHigh' | 'privateFromJunior';
  university: 'national' | 'private' | 'none';
  /** 大学生への仕送り（月） */
  studentAllowance: number;

  // 資産
  deposit: number;
  cash: number;
  investment: number;
  /** 毎月の積み立て。仕事をやめるまで */
  monthlyInvestment: number;
  account: 'nisa' | 'taxable';
  returnPercent: number;
  depositRatePercent: number;

  // 年金
  pensionFrom: 'salary' | 'manual';
  /** pensionFrom が manual のときの、65歳からの年額 */
  pensionAmount: number;
  pensionStartAge: number;
  /** 将来の年金の水準。今の制度に対する率 */
  pensionLevelPercent: number;

  // 保険
  /** 保険料（月） */
  lifePremium: number;
  medicalPremium: number;
  insuredUntilAge: number;
  selfDeathBenefit: number;
  partnerDeathBenefit: number;
  /** 働けないときの保険金（月） */
  disabilityBenefit: number;
  /** どちらかが亡くなった後の生活費 */
  livingAfterDeathPercent: number;

  // そのほか
  /** 介護や葬儀。85歳の年にまとめて */
  careCost: number;
  inflationPercent: number;
  events: LifeEvent[];
};

/** もしもの条件。age は自分の年齢 */
export type Risk =
  /** extraBenefit は、足りない額を探すために上乗せする死亡保険金（今の価値） */
  | { kind: 'selfDeath' | 'partnerDeath'; age: number; extraBenefit?: number }
  | { kind: 'sickness'; age: number; years: number };

/** その年の、1人分の給料と給付 */
export type WorkYear = {
  /** 休みや時短がないときの年収 */
  fullSalary: number;
  salary: number;
  maternity: number;
  childcare: number;
  /** 産休・育休で休んだ割合。0〜1 */
  off: number;
};

/** 1年分の結果。「今の価値」で持つ。そのときの金額にするには priceLevel を掛ける */
export type LifeYear = {
  index: number;
  age: number;
  year: number;
  /** 今を1としたときの物価 */
  priceLevel: number;
  /** この年に起きること */
  events: string[];
  /** 前の年から続いていること */
  ongoing: string[];

  /** 給料の手取り */
  wages: number;
  /** 年金の手取り */
  pension: number;
  childAllowance: number;
  /** 退職金、死亡保険金、ライフイベントの収入など */
  lumpSum: number;
  maternity: number;
  childcare: number;
  birthGrant: number;
  survivorPension: number;
  /** 傷病手当金と、働けないときの保険金 */
  sicknessBenefit: number;
  income: number;

  living: number;
  housing: number;
  education: number;
  insurance: number;
  /** 大きな出費 */
  large: number;
  expense: number;

  balance: number;
  /** その年の終わりの預金。足りないときはマイナス */
  deposit: number;
  cash: number;
  /** NISA、課税口座、iDeCo の合計 */
  investment: number;
  total: number;

  /** lumpSum のうち、亡くなったことで受け取る額 */
  deathPayout: number;
  /** 自分の年金（税と保険料を引く前） */
  grossPension: number;
  /** 実際に引けた住宅ローン控除 */
  housingCredit: Record<Person, number>;
  self: WorkYear;
  partner: WorkYear;
};

const WORK_START_AGE = 22;
const RAISE_UNTIL_AGE = 60;
const CARE_AGE = 85;
/** くり返すイベントの、ふだんの最後の年齢 */
export const REPEAT_UNTIL_AGE = 74;
/** 今までの平均年収の仮定。今の年収に対する率 */
const PAST_SALARY_SHARE = 0.8;

const sum = (values: number[]) => values.reduce((total, v) => total + v, 0);

function educationCost(age: number, plan: LifePlan): number {
  if (age < 3) return 0;
  if (age < 6) return SCHOOL_COST.kindergartenPrivate;
  if (age < 12) return SCHOOL_COST.elementaryPublic;
  if (age < 15) return plan.schooling === 'privateFromJunior' ? SCHOOL_COST.juniorPrivate : SCHOOL_COST.juniorPublic;
  if (age < 18) return plan.schooling === 'public' ? SCHOOL_COST.highPublic : SCHOOL_COST.highPrivate;
  if (age >= 22 || plan.university === 'none') return 0;
  const { yearly, entrance } = UNIVERSITY_COST[plan.university];
  return yearly + (age === 18 ? entrance : 0) + plan.studentAllowance * 12;
}

/** 児童手当の年額 */
function childAllowance(ages: number[]): number {
  return sum(
    ages.map((age, i) => {
      if (age < 0 || age >= CHILD_ALLOWANCE.until) return 0;
      const older = ages.filter((a, j) => a < CHILD_ALLOWANCE.countUntil && (a > age || (a === age && j < i)));
      if (older.length >= 2) return CHILD_ALLOWANCE.third;
      return age < 3 ? CHILD_ALLOWANCE.under3 : CHILD_ALLOWANCE.from3;
    }),
  );
}

/** 受け取り始める年齢による、年金の増減 */
function pensionStartRate(startAge: number): number {
  const { standardAge, earlyPerMonth, latePerMonth } = OLD_AGE_PENSION;
  const months = (startAge - standardAge) * 12;
  return 1 + months * (months < 0 ? earlyPerMonth : latePerMonth);
}

/** 遺族年金の子の加算（年額） */
function survivorChildBonus(children: number, year: number, rules: Rules): number {
  const monthly = monthlyValues(rules.survivorChild, year).map(
    ({ firstTwo, fromThird }) => Math.min(2, children) * firstTwo + Math.max(0, children - 2) * fromThird,
  );
  return sum(monthly) / 12;
}

/** 住宅ローンの1本分。金額は、そのときの金額 */
export type Loan = {
  owner: Person;
  /** 借りる額。今払っているローンでは、わからないので0 */
  amount: number;
  yearlyPayment: number;
  years: number;
  /** 控除を受ける割合 */
  creditShare: Record<Person, number>;
  /** この人が亡くなると、なくなる */
  clearedBy: Record<Person, boolean>;
  balanceAfter: (paidMonths: number) => number;
};

function repayment(amount: number, years: number, ratePercent: number) {
  const rate = ratePercent / 1200;
  const months = Math.max(1, years * 12);
  const monthlyPayment = rate ? (amount * rate) / (1 - Math.pow(1 + rate, -months)) : amount / months;
  return {
    amount,
    years,
    yearlyPayment: monthlyPayment * 12,
    balanceAfter(paidMonths: number): number {
      if (!rate) return amount * (1 - paidMonths / months);
      const growth = Math.pow(1 + rate, paidMonths);
      return amount * growth - (monthlyPayment * (growth - 1)) / rate;
    },
  };
}

/** 住宅ローン。ペアローンは2本、ほかは1本 */
export function housingLoans(plan: LifePlan): Loan[] {
  if (plan.home === 'rent') return [];
  const pair = plan.loanType === 'pair';
  const joint = plan.loanType === 'jointDebt';
  const total = Math.max(0, plan.housePrice - plan.downPayment);
  const partnerAmount = pair ? Math.min(total, plan.partnerLoanAmount) : 0;
  const current = (monthly: number, years: number) => ({
    amount: 0,
    years,
    yearlyPayment: monthly * 12,
    balanceAfter: () => 0,
  });
  const buying = plan.home === 'planToBuy';
  const together = (pair || joint) && plan.loanInsuredTogether;
  const clearedBy = (owner: Person) => ({
    self: plan.loanInsured && (together || owner === 'self'),
    partner: plan.loanInsured && (together || owner === 'partner'),
  });

  const selfShare = joint ? plan.loanSelfSharePercent / 100 : 1;
  const loans: Loan[] = [
    {
      ...(buying
        ? repayment(total - partnerAmount, plan.loanYears, plan.loanRatePercent)
        : current(plan.loanPayment, plan.loanYearsLeft)),
      owner: 'self',
      creditShare: { self: selfShare, partner: 1 - selfShare },
      clearedBy: clearedBy('self'),
    },
  ];
  if (pair) {
    loans.push({
      ...(buying
        ? repayment(partnerAmount, plan.partnerLoanYears, plan.partnerLoanRatePercent)
        : current(plan.partnerLoanPayment, plan.partnerLoanYearsLeft)),
      owner: 'partner',
      creditShare: { self: 0, partner: 1 },
      clearedBy: clearedBy('partner'),
    });
  }
  return loans.filter((loan) => loan.yearlyPayment > 0);
}

/** そのイベントが起きる年か */
function happensAt(event: LifeEvent, age: number): boolean {
  const last = event.untilAge ?? (event.repeatYears ? REPEAT_UNTIL_AGE : event.age);
  return age >= event.age && age <= last && (age - event.age) % (event.repeatYears ?? 1) === 0;
}

/** 年収の変化や休みが続いている年か */
const isActive = (event: LifeEvent, age: number) =>
  age >= event.age && age <= (event.kind === 'break' ? event.age + event.years - 1 : (event.untilAge ?? Infinity));

/** 老後の年金を決める、給料の記録 */
class PensionRecord {
  private total: number;
  private years: number;

  constructor(
    salary: number,
    pastYears: number,
    private readonly rules: Rules,
  ) {
    // 過去の上限は、今の上限と同じとみなす
    const counted = pensionableSalary(salary * PAST_SALARY_SHARE, FIRST_YEAR - 1, rules);
    this.total = counted * pastYears;
    this.years = pastYears;
  }

  add(salary: number, year: number) {
    this.total += pensionableSalary(salary, year, this.rules);
    this.years++;
  }

  /** 報酬比例の年金（年額） */
  get earningsPart() {
    return this.total * OLD_AGE_PENSION.earningsRate;
  }

  /** 遺族厚生年金のもとになる年額。加入が短い人は25年とみなす */
  get survivorPart() {
    if (!this.years) return 0;
    const average = this.total / this.years;
    const years = Math.max(SURVIVOR_PENSION.minimumYears, this.years);
    return average * OLD_AGE_PENSION.earningsRate * years * SURVIVOR_PENSION.share;
  }
}

type WorkInput = {
  who: Person;
  fullSalary: number;
  /** 賞与の割合。育休の給付は賞与を除いて計算する */
  bonusShare: number;
  /** もう1人の年収と育休の長さ */
  otherSalary: number;
  otherLeaveMonths: number;
  /** 給付の対象になるか。給料がない人や、扶養の中で働く人は対象外 */
  eligible: boolean;
  coupled: boolean;
  childAges: number[];
};

/** 産休・育休・時短を反映した、1人分の給料と給付 */
function workInYear(plan: LifePlan, input: WorkInput): WorkYear {
  const { who, fullSalary, childAges } = input;
  if (!input.eligible) return { fullSalary, salary: fullSalary, maternity: 0, childcare: 0, off: 0 };

  const givesBirth = plan.birthParent === who;
  const monthlyPay = (fullSalary * (1 - input.bonusShare)) / 12;
  const born = childAges.filter((age, i) => plan.childAges[i] <= 0 && age >= 0);

  // ひとりのときは、自分が出産する場合だけ休む
  const takesLeave = input.coupled || (who === 'self' && givesBirth);
  const leaves = born
    .filter((age) => takesLeave && age <= 2)
    .map((age) =>
      leaveInYear(
        {
          monthlyPay,
          leaveMonths: who === 'self' ? plan.selfLeaveMonths : plan.partnerLeaveMonths,
          givesBirth,
          // 出産する人は、相手が休むか、相手に給料がなければ上乗せがある
          bothTakeLeave:
            !givesBirth || input.otherLeaveMonths >= CHILDCARE_BENEFIT.bothMinimumMonths || !input.otherSalary,
        },
        age,
      ),
    );
  const off = Math.min(1, sum(leaves.map((l) => l.off)));

  const shortTimeChildren =
    plan.shortTimeBy === who && off < 1 ? born.filter((age) => age < plan.shortTimeUntilAge) : [];
  const shortTimeShare = shortTimeChildren.length ? plan.shortTimePayPercent / 100 : 1;
  const salary = fullSalary * (1 - off) * shortTimeShare;
  const shortTimeBenefit =
    shortTimeChildren.some((age) => age < CHILDCARE_BENEFIT.shortTimeUntil) &&
    monthlyPay * shortTimeShare < CHILDCARE_BENEFIT.shortTimeCap
      ? salary * (1 - input.bonusShare) * CHILDCARE_BENEFIT.shortTimeRate
      : 0;

  return {
    fullSalary,
    salary,
    maternity: sum(leaves.map((l) => l.maternity)),
    childcare: sum(leaves.map((l) => l.childcare)) + shortTimeBenefit,
    off,
  };
}

/** 投資の口座。cost は取得額（今の価値） */
type Holding = { value: number; cost: number };

/** 足りない額 shortage を、税を引いた後の額で用意できるだけ売る。戻り値は用意できた額 */
function sellFor(holding: Holding, shortage: number, taxed: boolean): number {
  if (shortage <= 0 || holding.value <= 0) return 0;
  const taxRate = taxed ? Math.max(0, 1 - holding.cost / holding.value) * CAPITAL_GAINS_TAX_RATE : 0;
  const sold = Math.min(holding.value, shortage / (1 - taxRate));
  holding.cost *= 1 - sold / holding.value;
  holding.value -= sold;
  return sold * (1 - taxRate);
}

export type SimulationOptions = {
  risk?: Risk;
  /** 生活費に足す額（月） */
  extraLivingCost?: number;
  /** 制度の数字。ふだんは指定しない */
  rules?: Rules;
};

/** 今の年齢から endAge までを1年ずつ試算する */
export function simulateLifePlan(plan: LifePlan, options: SimulationOptions = {}): LifeYear[] {
  const { risk, extraLivingCost = 0, rules = RULES } = options;
  const inflation = 1 + plan.inflationPercent / 100;
  /** 物価上昇を差し引いた伸び */
  const realGrowth = (percent: number) => (1 + percent / 100) / inflation;
  const investmentGrowth = realGrowth(plan.returnPercent);
  const depositGrowth = realGrowth(plan.depositRatePercent);
  const raise = realGrowth(plan.raisePercent);

  const hasPartner = plan.partner !== 'none';
  const buyIndex = plan.home === 'planToBuy' ? plan.buyAge - plan.age : -1;
  const loans = housingLoans(plan);
  const bonusShare = plan.salary ? Math.min(1, plan.bonus / plan.salary) : 0;
  const pensionLevel = plan.pensionLevelPercent / 100;
  const childName = (i: number) => (plan.childAges.length > 1 ? `子ども${i + 1}` : '子ども');
  const independentAge = plan.university === 'none' ? 18 : 22;

  const pastYears = (age: number, retireAge: number) => Math.max(0, Math.min(age, retireAge) - WORK_START_AGE);
  const selfRecord = new PensionRecord(plan.salary, pastYears(plan.age, plan.retireAge), rules);
  const partnerInsured = hasPartner && plan.partnerSalary >= DEPENDENT_SALARY_LIMIT;
  const partnerRecord = new PensionRecord(
    plan.partnerSalary,
    partnerInsured ? pastYears(plan.partnerAge, plan.partnerRetireAge) : 0,
    rules,
  );

  let deposit = plan.deposit;
  let cash = plan.cash;
  let ideco = plan.idecoBalance;
  const opening = { value: plan.investment, cost: plan.investment };
  const nisa: Holding = plan.account === 'nisa' ? opening : { value: 0, cost: 0 };
  const taxable: Holding = plan.account === 'nisa' ? { value: 0, cost: 0 } : opening;

  /** 亡くなった人の年金の記録と、遺された人が最後に子どもを育てていた年齢 */
  let survivor: { base: number; limitedFromAge: number } | null = null;

  const years: LifeYear[] = [];
  for (let index = 0; index <= Math.max(0, plan.endAge - plan.age); index++) {
    const age = plan.age + index;
    const partnerAge = plan.partnerAge + index;
    const year = FIRST_YEAR + index;
    /** そのときの金額を、今の価値に直す率 */
    const toPresent = Math.pow(inflation, -index);
    const events: string[] = [];
    const ongoing: string[] = [];

    const coupled = plan.partner === 'married' || (plan.partner === 'planned' && age >= plan.marriageAge);
    const selfDead = risk?.kind === 'selfDeath' && age >= risk.age;
    const partnerDead = coupled && risk?.kind === 'partnerDeath' && age >= risk.age;
    const sickYear = risk?.kind === 'sickness' && age >= risk.age && age < risk.age + risk.years ? age - risk.age : -1;
    const sick = sickYear >= 0;
    const partnerAlive = coupled && !partnerDead;

    // ---- 給料 ----
    const raisedSince = (fromIndex: number, startAge: number) =>
      Math.pow(raise, Math.max(0, Math.min(RAISE_UNTIL_AGE - startAge, index) - fromIndex));
    /** 転職や休みを入れた、その年の年収 */
    const fullSalary = (who: Person) => {
      const current = plan.events.filter((e) => 'who' in e && e.who === who && isActive(e, age));
      if (current.some((e) => e.kind === 'break')) return 0;
      const [startAge, salary] =
        who === 'self' ? [plan.age, plan.salary] : [plan.partnerAge, plan.partnerSalary];
      const job = current.sort((a, b) => a.age - b.age).pop();
      return job?.kind === 'job'
        ? job.salary * raisedSince(Math.min(job.age - plan.age, RAISE_UNTIL_AGE - startAge), startAge)
        : salary * raisedSince(0, startAge);
    };
    const selfFull =
      age < plan.retireAge && !selfDead
        ? fullSalary('self') * (age >= RAISE_UNTIL_AGE ? plan.payFrom60Percent / 100 : 1)
        : 0;
    const partnerFull =
      hasPartner && partnerAge < plan.partnerRetireAge && !partnerDead ? fullSalary('partner') : 0;
    const partnerFullInsured = partnerFull >= DEPENDENT_SALARY_LIMIT;

    const childAges = plan.childAges.map((a) => a + index);
    const self = workInYear(plan, {
      who: 'self',
      fullSalary: selfFull,
      bonusShare,
      otherSalary: partnerFull,
      otherLeaveMonths: plan.partnerLeaveMonths,
      eligible: selfFull > 0,
      coupled,
      childAges,
    });
    const partner = workInYear(plan, {
      who: 'partner',
      fullSalary: partnerFull,
      bonusShare: 0,
      otherSalary: selfFull,
      otherLeaveMonths: plan.selfLeaveMonths,
      eligible: partnerFullInsured && coupled,
      coupled,
      childAges,
    });

    let selfSalary = self.salary;
    const partnerSalary = coupled ? partner.salary : 0;
    let sicknessBenefit = 0;
    if (sick && selfFull) {
      const monthlyPay = Math.min((selfFull * (1 - bonusShare)) / 12, HEALTH_INSURANCE.monthlyCap);
      sicknessBenefit =
        monthlyPay * HEALTH_ALLOWANCE.rate * (HEALTH_ALLOWANCE.sicknessMonths[sickYear] ?? 0) +
        plan.disabilityBenefit * 12 * toPresent;
      selfSalary = 0;
    }

    // ---- 年金 ----
    if (selfFull && !sick) selfRecord.add(selfFull, year);
    if (partnerFullInsured) partnerRecord.add(partnerFull, year);

    const selfPension =
      !selfDead && age >= plan.pensionStartAge
        ? (plan.pensionFrom === 'salary' ? OLD_AGE_PENSION.basic + selfRecord.earningsPart : plan.pensionAmount) *
          pensionStartRate(plan.pensionStartAge) *
          pensionLevel
        : 0;
    const partnerPension =
      partnerAlive && partnerAge >= OLD_AGE_PENSION.standardAge
        ? (OLD_AGE_PENSION.basic + partnerRecord.earningsPart) * pensionLevel
        : 0;

    let survivorPension = 0;
    if (risk && coupled && (selfDead || partnerDead)) {
      const survivorAge = selfDead ? partnerAge : age;
      const ageAtDeath = survivorAge - (age - risk.age);
      survivor ??= { base: (selfDead ? selfRecord : partnerRecord).survivorPart, limitedFromAge: ageAtDeath };
      const minors = childAges.filter((a) => a >= 0 && a < 18).length;
      if (minors) {
        survivorPension = SURVIVOR_PENSION.basic + survivorChildBonus(minors, year, rules) + survivor.base;
        // 子どもが18歳になってから、5年間の給付が始まる
        survivor.limitedFromAge = survivorAge + 1;
      } else {
        const ownEarningsPart =
          survivorAge >= OLD_AGE_PENSION.standardAge ? (selfDead ? partnerRecord : selfRecord).earningsPart : 0;
        if (ageAtDeath >= SURVIVOR_PENSION.unlimitedFrom) {
          survivorPension = Math.max(0, survivor.base - ownEarningsPart);
        } else if (survivorAge < survivor.limitedFromAge + SURVIVOR_PENSION.limitedYears) {
          survivorPension = Math.max(0, survivor.base * SURVIVOR_PENSION.limitedBoost - ownEarningsPart);
        }
      }
      survivorPension *= pensionLevel;
    }

    // ---- 住まい ----
    const housingCredit: Record<Person, number> = { self: 0, partner: 0 };
    let housing = plan.homeUpkeep * 12;
    const since = plan.home === 'own' ? index : index - buyIndex;
    if (plan.home === 'rent' || since < 0) {
      housing = plan.rent * 12;
    } else {
      if (plan.home === 'planToBuy' && since === 0) {
        housing += plan.downPayment + plan.housePrice * HOUSE_PURCHASE_COST_RATE;
        events.push('家を買う');
      }
      // 買う前に亡くなっていたら、ローンは残る
      const owned = plan.home === 'own' || (!!risk && risk.age > plan.buyAge);
      const balances = { self: 0, partner: 0 };
      const ended: Person[] = [];
      for (const loan of loans) {
        if (owned && ((selfDead && loan.clearedBy.self) || (partnerDead && loan.clearedBy.partner))) continue;
        if (since && since === loan.years) ended.push(loan.owner);
        if (since >= loan.years) continue;
        housing += loan.yearlyPayment * toPresent;
        const balance = Math.max(0, loan.balanceAfter((since + 1) * 12));
        balances.self += balance * loan.creditShare.self;
        balances.partner += balance * loan.creditShare.partner;
      }
      if (ended.length) {
        const other = loans.length > 1 && ended.length === 1;
        events.push(`${other ? (ended[0] === 'self' ? '自分の' : '配偶者の') : ''}住宅ローンが終わる`);
      }
      if (plan.home === 'planToBuy' && since < HOUSING_LOAN_CREDIT.years) {
        // 上限は、1人ずつにかかる
        const credit = (balance: number) =>
          Math.min(balance * HOUSING_LOAN_CREDIT.rate, plan.housingCreditCap) * toPresent;
        housingCredit.self = selfDead ? 0 : credit(balances.self);
        housingCredit.partner = partnerAlive ? credit(balances.partner) : 0;
      }
    }

    // ---- 税と社会保険 ----
    const dependentAges = childAges.filter((a) => a >= 0 && a < 23 && (a < 18 || plan.university !== 'none'));
    const idecoPaid = selfSalary ? plan.ideco * 12 * toPresent : 0;
    const insured = age < plan.insuredUntilAge;
    const insurance = insured
      ? ((selfDead ? 0 : plan.lifePremium) + plan.medicalPremium) * 12 * toPresent
      : 0;

    const selfOnLeave = self.off > 0 || sicknessBenefit > 0;
    const coveredBySelf = selfFull > 0 && !sick;
    const coveredByPartner = partnerFullInsured && coupled;
    const socialWithoutWork = (a: number) => (a < 60 ? SOCIAL_AFTER_WORK.under60 : SOCIAL_AFTER_WORK.from60);

    let selfOtherSocial = 0;
    if (!selfDead) {
      if (selfPension) selfOtherSocial = selfPension * SOCIAL_AFTER_WORK.pensionShare;
      else if (!selfSalary && !selfOnLeave && !coveredByPartner) selfOtherSocial = socialWithoutWork(age);
    }
    let partnerOtherSocial = 0;
    if (partnerAlive) {
      const working = partnerSalary >= DEPENDENT_SALARY_LIMIT || partner.off > 0;
      if (partnerPension) partnerOtherSocial = partnerPension * SOCIAL_AFTER_WORK.pensionShare;
      else if (!working && !coveredBySelf) partnerOtherSocial = socialWithoutWork(partnerAge);
    }

    const partnerIncome = partnerAlive
      ? partnerSalary -
        salaryDeduction(partnerSalary, year) +
        partnerPension -
        pensionDeduction(partnerPension, partnerAge >= 65)
      : undefined;
    const selfTax = calculateTax(
      {
        age,
        year,
        salary: selfSalary,
        pension: selfPension,
        spouseIncome: partnerIncome,
        dependentAges: selfDead ? [] : dependentAges,
        ideco: idecoPaid,
        otherDeduction: plan.otherDeduction,
        insurance:
          insured && !selfDead
            ? insuranceDeduction(plan.lifePremium * 12, plan.medicalPremium * 12, dependentAges.length > 0, year)
            : undefined,
        housingCredit: housingCredit.self,
        otherSocial: selfOtherSocial,
      },
      rules,
    );
    const partnerTax = calculateTax(
      {
        age: partnerAge,
        year,
        salary: partnerSalary,
        pension: partnerPension,
        dependentAges: selfDead ? dependentAges : [],
        noSocialInsurance: !partnerFullInsured,
        housingCredit: housingCredit.partner,
        otherSocial: partnerOtherSocial,
      },
      rules,
    );
    // 収入がない年は、保険料だけが出ていく
    const selfNet = selfDead ? 0 : selfSalary + selfPension ? selfTax.net : -selfOtherSocial;
    const partnerNet = !partnerAlive ? 0 : partnerSalary + partnerPension ? partnerTax.net : -partnerOtherSocial;

    // ---- 一時金 ----
    let lumpSum = 0;
    if (age === plan.retireAge && !selfDead) {
      events.push('仕事をやめる');
      lumpSum += plan.retirementBenefit;
    }
    if (age === Math.max(60, plan.retireAge) && ideco > 0 && !selfDead) {
      lumpSum += ideco;
      ideco = 0;
      events.push('iDeCoを受け取る');
    }
    if (lumpSum) lumpSum -= retirementTax(lumpSum, Math.max(1, plan.retireAge - WORK_START_AGE));

    let deathPayout = 0;
    if (risk && risk.kind !== 'sickness' && age === risk.age && (selfDead || partnerDead)) {
      events.push(selfDead ? '自分が亡くなる' : '配偶者が亡くなる');
      const benefit = selfDead ? plan.selfDeathBenefit : plan.partnerDeathBenefit;
      deathPayout = (insured ? benefit * toPresent : 0) + (risk.extraBenefit ?? 0);
      if (selfDead) {
        deathPayout += ideco;
        ideco = 0;
      }
      lumpSum += deathPayout;
    }
    if (sickYear === 0) events.push('病気で休む');
    if (index && age === plan.pensionStartAge && !selfDead) events.push('年金が始まる');
    if (index && partnerAlive && partnerAge === OLD_AGE_PENSION.standardAge) events.push('配偶者の年金が始まる');
    if (index && partnerAlive && partnerAge === plan.partnerRetireAge && plan.partnerSalary) {
      events.push('配偶者が仕事をやめる');
    }

    // ---- 支出 ----
    let large = plan.yearlyExtra;
    let birthGrant = 0;
    if (plan.partner === 'planned' && age === plan.marriageAge) {
      large += plan.marriageCost;
      events.push('結婚');
    }
    childAges.forEach((a, i) => {
      if (a === 0) {
        events.push(`${childName(i)}が生まれる`);
        large += plan.birthCost;
        birthGrant += BIRTH_LUMP_SUM;
      }
      if (a === 6) events.push(`${childName(i)}が小学校へ`);
      if (a === 15) events.push(`${childName(i)}が高校へ`);
      if (a === 18 && plan.university !== 'none') events.push(`${childName(i)}が大学へ`);
    });
    const leaveName = (who: Person) => (plan.birthParent === who ? '産休・育休' : '育休');
    if (self.off > 0) events.push(`自分の${leaveName('self')}`);
    if (coupled && partner.off > 0) events.push(`配偶者の${leaveName('partner')}`);

    // 今いる子どもの生活費は livingCost に入っているので、独立したら引く
    const childLiving = sum(
      childAges.map((a, i) => {
        if (plan.childAges[i] <= 0) return a >= 0 && a < independentAge ? plan.childLivingCost : 0;
        return a >= independentAge ? -plan.childLivingCost : 0;
      }),
    );
    const baseLiving =
      plan.livingCost + extraLivingCost + (plan.partner === 'planned' && coupled ? plan.marriageLivingCost : 0);
    const living = Math.max(
      0,
      baseLiving *
        12 *
        (age >= plan.retireAge ? plan.livingAfterRetirePercent / 100 : 1) *
        (selfDead || partnerDead ? plan.livingAfterDeathPercent / 100 : 1) +
        childLiving * 12,
    );

    for (const event of plan.events) {
      const last = event.kind === 'break' ? event.age + event.years - 1 : event.untilAge;
      const name = 'who' in event && event.who === 'partner' ? `${event.label}（配偶者）` : event.label;
      // 続くものは、始まる年だけを出来事とする
      const lasts = last !== undefined && last > event.age && !event.repeatYears;
      if (age === event.age) events.push(lasts ? `${name}（${last}歳まで）` : name);
      else if (lasts && age > event.age && age <= last) ongoing.push(name);
      else if (event.repeatYears && happensAt(event, age)) events.push(name);
      if (!happensAt(event, age)) continue;
      if (event.kind === 'expense') large += event.amount;
      if (event.kind === 'income') lumpSum += event.amount;
    }
    if (plan.careCost && age === Math.min(CARE_AGE, plan.endAge)) {
      large += plan.careCost;
      events.push('介護や葬儀');
    }

    // ---- 収支と資産 ----
    const maternity = self.maternity + (coupled ? partner.maternity : 0);
    const childcare = self.childcare + (coupled ? partner.childcare : 0);
    const allowance = childAllowance(childAges);
    const education = sum(childAges.map((a) => educationCost(a, plan)));
    const income =
      selfNet +
      partnerNet +
      allowance +
      lumpSum +
      maternity +
      childcare +
      birthGrant +
      survivorPension +
      sicknessBenefit;
    const expense = living + housing + education + large + insurance;
    const balance = income - expense;

    // 預金が足りなくなる年は、積み立てを減らす
    const planned = age < plan.retireAge && deposit >= 0 ? plan.monthlyInvestment * 12 * toPresent : 0;
    const invested = Math.min(planned, Math.max(0, deposit + balance - idecoPaid));

    for (const holding of [nisa, taxable]) {
      holding.value *= investmentGrowth;
      if (index) holding.cost /= inflation;
    }
    if (index) cash /= inflation;

    // その年に積み立てた分は、平均して半年分だけ増える
    const halfYear = Math.sqrt(investmentGrowth);
    const nisaRoom = Math.min(NISA.perYear * toPresent, NISA.total * toPresent - nisa.cost);
    const toNisa = plan.account === 'nisa' ? Math.max(0, Math.min(invested, nisaRoom)) : 0;
    nisa.value += toNisa * halfYear;
    nisa.cost += toNisa;
    taxable.value += (invested - toNisa) * halfYear;
    taxable.cost += invested - toNisa;
    ideco = ideco * investmentGrowth + idecoPaid * halfYear;

    deposit = (deposit > 0 ? deposit * depositGrowth : deposit) + balance - idecoPaid - invested;
    // 足りないときは、課税口座、NISA、現金の順に使う
    deposit += sellFor(taxable, -deposit, true);
    deposit += sellFor(nisa, -deposit, false);
    if (deposit < 0) {
      const used = Math.min(cash, -deposit);
      cash -= used;
      deposit += used;
    }
    const investment = nisa.value + taxable.value + ideco;

    years.push({
      index,
      age,
      year,
      priceLevel: Math.pow(inflation, index),
      events,
      ongoing,
      wages: (selfSalary ? selfTax.net : 0) + (partnerSalary ? partnerTax.net : 0),
      pension: (selfSalary ? 0 : selfNet) + (partnerSalary ? 0 : partnerNet),
      childAllowance: allowance,
      lumpSum,
      maternity,
      childcare,
      birthGrant,
      survivorPension,
      sicknessBenefit,
      income,
      living,
      housing,
      education,
      insurance,
      large,
      expense,
      balance,
      deposit,
      cash,
      investment,
      total: deposit + cash + investment,
      deathPayout,
      grossPension: selfPension,
      housingCredit: { self: selfTax.housingCredit, partner: partnerTax.housingCredit },
      self,
      partner,
    });
  }
  return years;
}

/** これより少ないと「足りない」とみなす（万円）。計算の誤差を不足と扱わないため */
const SHORTAGE = -0.5;

const SEARCH_STEPS = 12;

/** お金が足りなくなる最初の年。最後まで足りるなら undefined */
export const firstShortage = (years: LifeYear[], fromAge = 0) =>
  years.find((y) => y.age >= fromAge && y.total < SHORTAGE);

/**
 * 最後まで足りる範囲で、生活費を月にいくら増やせるか（0.1万円単位）。
 * マイナスは、減らす必要がある額。生活費を0にしても足りなければ null。増やせる額は100万円まで探す
 */
export function livingCostMargin(plan: LifePlan, rules?: Rules): number | null {
  const lasts = (extraLivingCost: number) => !firstShortage(simulateLifePlan(plan, { extraLivingCost, rules }));
  const short = !lasts(0);
  let low = short ? -plan.livingCost : 0;
  let high = short ? 0 : 100;
  if (short && !lasts(low)) return null;
  for (let i = 0; i < SEARCH_STEPS; i++) {
    const middle = (low + high) / 2;
    if (lasts(middle)) low = middle;
    else high = middle;
  }
  return Math.floor(low * 10) / 10;
}

const MAX_EXTRA_BENEFIT = 20000;

/**
 * 亡くなったときに、最後まで足りるにはあといくら死亡保険金が要るか（そのときの金額、10万円単位）。
 * 2億円あっても足りなければ null
 */
export function extraBenefitNeeded(
  plan: LifePlan,
  risk: Extract<Risk, { extraBenefit?: number }>,
  rules?: Rules,
): number | null {
  const run = (extraBenefit: number) => simulateLifePlan(plan, { risk: { ...risk, extraBenefit }, rules });
  const lasts = (extraBenefit: number) => !firstShortage(run(extraBenefit));
  const years = run(0);
  if (!firstShortage(years, risk.age)) return 0;
  if (!lasts(MAX_EXTRA_BENEFIT)) return null;
  let low = 0;
  let high = MAX_EXTRA_BENEFIT;
  for (let i = 0; i < SEARCH_STEPS; i++) {
    const middle = (low + high) / 2;
    if (lasts(middle)) high = middle;
    else low = middle;
  }
  const priceLevel = years.find((y) => y.age === risk.age)?.priceLevel ?? 1;
  return Math.ceil((high * priceLevel) / 10) * 10;
}
