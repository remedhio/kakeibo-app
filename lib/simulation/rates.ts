/**
 * 将来の見通しで使う、税・社会保険・給付・費用の数字。
 * 毎年変わるので、数字を直すときはこのファイルだけを見ればよいようにしてある。
 *
 * - 単位は、断りがなければ万円。率は 0.05 = 5%
 * - 2027年1月1日に出典と照合したのは、基礎控除、給与所得控除、生命保険料控除、社会保険の率、
 *   厚生年金の上限、年金と遺族年金の額、出産手当金、育休などの給付の上限、教育費。
 *   ほかの数字はデザインの計算から写し、確認先のURLを付けた
 */

/** 試算の1年目 */
export const FIRST_YEAR = 2027;

type Bracket = { upTo: number; rate: number; minus: number };

/** その金額が入る区分を返す。表の最後は Infinity にしておく */
export const bracketOf = <T extends { upTo: number }>(table: readonly T[], value: number): T =>
  table.find((row) => value <= row.upTo) ?? table[table.length - 1];

// ---- 所得税・住民税 ----

/**
 * 所得税の速算表
 * https://www.nta.go.jp/taxes/shiraberu/taxanswer/shotoku/2260.htm
 */
export const INCOME_TAX_BRACKETS: readonly Bracket[] = [
  { upTo: 195, rate: 0.05, minus: 0 },
  { upTo: 330, rate: 0.1, minus: 9.75 },
  { upTo: 695, rate: 0.2, minus: 42.75 },
  { upTo: 900, rate: 0.23, minus: 63.6 },
  { upTo: 1800, rate: 0.33, minus: 153.6 },
  { upTo: 4000, rate: 0.4, minus: 279.6 },
  { upTo: Infinity, rate: 0.45, minus: 479.6 },
];

/**
 * 所得税に上乗せする率。2026年までは復興特別所得税2.1%、
 * 2027年からは復興特別所得税1.1%と防衛特別所得税1%で、合計は変わらない
 * https://www.mof.go.jp/tax_policy/tax_reform/outline/fy2026/08taikou_06.htm
 */
export const INCOME_TAX_SURCHARGE = 0.021;

/**
 * 所得税の基礎控除と給与所得控除の上乗せが続く最後の年（令和9年分）
 * https://www.mof.go.jp/tax_policy/tax_reform/outline/fy2026/explanation/PDF/p0011-0088.pdf
 */
export const TEMPORARY_DEDUCTION_LAST_YEAR = 2027;

/**
 * 所得税の基礎控除（合計所得金額ごと）。令和8・9年分
 * https://www.nta.go.jp/publication/pamph/koho/kurashi/html/01_1.htm
 */
export const BASIC_DEDUCTION_TEMPORARY = [
  { upTo: 489, amount: 104 },
  { upTo: 655, amount: 67 },
  { upTo: 2350, amount: 62 },
  { upTo: 2400, amount: 48 },
  { upTo: 2450, amount: 32 },
  { upTo: 2500, amount: 16 },
  { upTo: Infinity, amount: 0 },
] as const;

/**
 * 所得税の基礎控除。令和10年分から
 * https://www.mof.go.jp/tax_policy/tax_reform/outline/fy2026/explanation/PDF/p0011-0088.pdf
 */
export const BASIC_DEDUCTION = [
  { upTo: 132, amount: 99 },
  { upTo: 2350, amount: 62 },
  { upTo: 2400, amount: 48 },
  { upTo: 2450, amount: 32 },
  { upTo: 2500, amount: 16 },
  { upTo: Infinity, amount: 0 },
] as const;

/**
 * 給与所得控除。最低額は令和8・9年分が74万円（収入220万円以下）、令和10年分から69万円
 * https://www.city.itabashi.tokyo.jp/tetsuduki/zei/shiryo/1066813.html
 */
export const SALARY_DEDUCTION = {
  temporaryMinimum: 74,
  temporaryMinimumUpTo: 220,
  minimum: 69,
  brackets: [
    { upTo: 360, rate: 0.3, plus: 8 },
    { upTo: 660, rate: 0.2, plus: 44 },
    { upTo: 850, rate: 0.1, plus: 110 },
    { upTo: Infinity, rate: 0, plus: 195 },
  ],
} as const;

/**
 * 公的年金等控除（ほかの所得が1,000万円以下の場合）
 * https://www.nta.go.jp/taxes/shiraberu/taxanswer/shotoku/1600.htm
 */
export const PENSION_DEDUCTION = {
  minimumFrom65: 110,
  minimumUnder65: 60,
  brackets: [
    { upTo: 410, rate: 0.25, plus: 27.5 },
    { upTo: 770, rate: 0.15, plus: 68.5 },
    { upTo: 1000, rate: 0.05, plus: 145.5 },
    { upTo: Infinity, rate: 0, plus: 195.5 },
  ],
} as const;

/**
 * 配偶者控除と配偶者特別控除（配偶者の合計所得金額ごと）。最初の区分に配偶者控除を含む
 * https://www.nta.go.jp/taxes/shiraberu/taxanswer/shotoku/1195.htm
 */
export const SPOUSE_DEDUCTIONS = [
  { upTo: 95, income: 38, resident: 33 },
  { upTo: 100, income: 36, resident: 33 },
  { upTo: 105, income: 31, resident: 31 },
  { upTo: 110, income: 26, resident: 26 },
  { upTo: 115, income: 21, resident: 21 },
  { upTo: 120, income: 16, resident: 16 },
  { upTo: 125, income: 11, resident: 11 },
  { upTo: 130, income: 6, resident: 6 },
  { upTo: 133, income: 3, resident: 3 },
] as const;

/** 本人の合計所得金額による、配偶者控除の減らし方。1,000万円を超えると受けられない */
export const SPOUSE_DEDUCTION_SHARE = [
  { upTo: 900, share: 1 },
  { upTo: 950, share: 2 / 3 },
  { upTo: 1000, share: 1 / 3 },
  { upTo: Infinity, share: 0 },
] as const;

/** 扶養に入れる人の合計所得金額の上限。出典は給与所得控除と同じ */
export const DEPENDENT_INCOME_LIMIT = 62;

/**
 * 扶養控除。gap は、住民税の調整控除に使う「人的控除額の差」
 * https://www.nta.go.jp/taxes/shiraberu/taxanswer/shotoku/1180.htm
 */
export const DEPENDENT_DEDUCTIONS = [
  { from: 19, to: 22, income: 63, resident: 45, gap: 18 },
  { from: 16, to: 18, income: 38, resident: 33, gap: 5 },
] as const;

/**
 * 住民税。均等割は森林環境税を含む
 * 非課税の範囲: https://www.city.ota.tokyo.jp/seikatsu/zeikin/kazei/hikazei.html
 */
export const RESIDENT_TAX = {
  rate: 0.1,
  flat: 0.5,
  basicDeduction: 43,
  /** 非課税になる合計所得金額。家族がいるときは perPerson × 人数（本人を含む）+ familyExtra */
  exemptAlone: 45,
  exemptPerPerson: 35,
  exemptFamilyExtra: 31,
  /** 調整控除 */
  adjustment: { rate: 0.05, basicGap: 5, spouseGap: 5, incomeBorder: 200, minimum: 0.25 },
} as const;

type InsuranceDeductionTable = readonly { upTo: number; rate: number; plus: number }[];

/**
 * 生命保険料控除（2012年以後の契約、年間の保険料ごと）
 * child は23歳未満の扶養親族がいる人の一般の生命保険料。令和9年分まで
 * https://www.nta.go.jp/publication/pamph/koho/kurashi/html/04_2.htm
 */
export const INSURANCE_DEDUCTION = {
  childLastYear: 2027,
  income: [
    { upTo: 2, rate: 1, plus: 0 },
    { upTo: 4, rate: 0.5, plus: 1 },
    { upTo: 8, rate: 0.25, plus: 2 },
    { upTo: Infinity, rate: 0, plus: 4 },
  ] as InsuranceDeductionTable,
  child: [
    { upTo: 3, rate: 1, plus: 0 },
    { upTo: 6, rate: 0.5, plus: 1.5 },
    { upTo: 12, rate: 0.25, plus: 3 },
    { upTo: Infinity, rate: 0, plus: 6 },
  ] as InsuranceDeductionTable,
  resident: [
    { upTo: 1.2, rate: 1, plus: 0 },
    { upTo: 3.2, rate: 0.5, plus: 0.6 },
    { upTo: 5.6, rate: 0.25, plus: 1.4 },
    { upTo: Infinity, rate: 0, plus: 2.8 },
  ] as InsuranceDeductionTable,
} as const;

/**
 * 退職所得控除
 * https://www.nta.go.jp/taxes/shiraberu/taxanswer/shotoku/1420.htm
 */
export const RETIREMENT_DEDUCTION = {
  minimum: 80,
  perYear: 40,
  longServiceFrom: 20,
  perYearAfter: 70,
  taxableShare: 0.5,
} as const;

/**
 * 住宅ローン控除。上限額は家の種類で変わるので、本人が入力する
 * https://www.mlit.go.jp/jutakukentiku/house/jutakukentiku_house_tk2_000017.html
 */
export const HOUSING_LOAN_CREDIT = {
  rate: 0.007,
  years: 13,
  /** 所得税から引ききれない分を住民税から引ける上限。課税所得に対する率と、額 */
  residentRate: 0.05,
  residentMax: 9.75,
} as const;

/** 家を買うときの諸費用。家の値段に対する率で、仮の数字 */
export const HOUSE_PURCHASE_COST_RATE = 0.07;

/** 投資の利益にかかる税 https://www.nta.go.jp/publication/pamph/koho/kurashi/html/04_5.htm */
export const CAPITAL_GAINS_TAX_RATE = 0.20315;

/**
 * NISAの枠。年間と、合計（取得額）
 * https://www.jili.or.jp/lifeplan/houseeconomy/843.html
 * https://www.fsa.go.jp/policy/nisa2/about/nisa2027/slide_202612.pdf
 */
export const NISA = { perYear: 360, total: 1800 } as const;

/** ふるさと納税の自己負担 */
export const FURUSATO = { ownCost: 0.2, residentShare: 0.2 } as const;

// ---- 社会保険（会社員の負担分） ----

/**
 * 令和8年度、協会けんぽの全国平均。労使で半分ずつ
 * 健康保険9.9%、介護保険1.62%、子ども・子育て支援金0.23%
 * https://www.kyoukaikenpo.or.jp/news/r08_jan/2574.html
 */
export const HEALTH_INSURANCE = {
  rate: 0.0495,
  careRate: 0.0081,
  careFrom: 40,
  careUntil: 65,
  childSupportRate: 0.00115,
  /** 標準報酬月額の上限 */
  monthlyCap: 139,
} as const;

/** 厚生年金。料率18.3%の半分。標準報酬月額の上限は RULES にある */
export const EMPLOYEE_PENSION = { rate: 0.0915, until: 70 } as const;

/** 雇用保険（一般の事業、令和8年度） https://www.mhlw.go.jp/content/001692566.pdf */
export const EMPLOYMENT_INSURANCE_RATE = 0.005;

/** 配偶者の扶養に入れる年収の上限。これ以上なら自分で社会保険に入る */
export const DEPENDENT_SALARY_LIMIT = 130;

/** 仕事をやめた後の健康保険などの仮の額（年額）。制度の数字ではない */
export const SOCIAL_AFTER_WORK = { under60: 40, from60: 20, pensionShare: 0.1 } as const;

// ---- 年金 ----

/**
 * 老齢年金。老齢基礎年金は令和8年度の満額（月70,608円）
 * https://www.nenkin.go.jp/oshirase/taisetu/kojin/2026/202604/0401.html
 * 報酬比例の乗率 https://www.nenkin.go.jp/service/yougo/hagyo/hoshuhirei.html
 * 繰下げの率 https://www.nenkin.go.jp/service/jukyu/seido/roureinenkin/kuriage-kurisage/20140421-02.html
 */
export const OLD_AGE_PENSION = {
  basic: (70608 * 12) / 10000,
  earningsRate: 0.005481,
  standardAge: 65,
  earlyPerMonth: 0.004,
  latePerMonth: 0.007,
} as const;

/**
 * 遺族年金。基礎年金は令和8年度。子の加算は RULES にある
 * https://www.nenkin.go.jp/service/riyoushabetsu/nenkiniin/kenshu/1.files/kyufu2026_02.pdf
 * 厚生年金の5年間の給付と1.3倍の加算は2028年4月から
 * https://www.mhlw.go.jp/stf/seisakunitsuite/bunya/0000147284_00020.html
 */
export const SURVIVOR_PENSION = {
  basic: 84.73,
  share: 0.75,
  /** 加入期間が短くても、この年数とみなす */
  minimumYears: 25,
  limitedYears: 5,
  limitedBoost: 1.3,
  /** この年齢以上で配偶者を亡くした人は、期限なしで受け取る */
  unlimitedFrom: 60,
} as const;

// ---- 年の途中で変わることが決まっている数字 ----

/** from（YYYY-MM）から value になる。古い順に並べ、最初の行はそれより前の月にも使う */
export type Schedule<T> = readonly { from: string; value: T }[];

/** その年の1月から12月までの値 */
export function monthlyValues<T>(schedule: Schedule<T>, year: number): T[] {
  return Array.from({ length: 12 }, (_, i) => {
    const month = `${year}-${String(i + 1).padStart(2, '0')}`;
    return schedule.reduce((found, row) => (row.from <= month ? row : found), schedule[0]).value;
  });
}

export type Rules = {
  /** 厚生年金の標準報酬月額の上限 */
  pensionMonthlyCap: Schedule<number>;
  /** 遺族年金の子の加算（年額） */
  survivorChild: Schedule<{ firstTwo: number; fromThird: number }>;
};

/**
 * 上限の引き上げ https://www.mhlw.go.jp/stf/seisakunitsuite/bunya/0000147284_00024.html
 * 子の加算の引き上げ https://www.jili.or.jp/lifeplan/lifesecurity/10620.html
 *   2028年4月からの281,700円は2024年度の価格。実際の額が決まったら直す
 */
export const RULES: Rules = {
  pensionMonthlyCap: [
    { from: '2020-09', value: 65 },
    { from: '2027-09', value: 68 },
    { from: '2028-09', value: 71 },
    { from: '2029-09', value: 75 },
  ],
  survivorChild: [
    { from: '2026-04', value: { firstTwo: 24.38, fromThird: 8.13 } },
    { from: '2028-04', value: { firstTwo: 28.17, fromThird: 28.17 } },
  ],
};

// ---- 出産・育児・病気の給付 ----

/**
 * 出産手当金と傷病手当金。1日あたりは標準報酬月額の30分の1の3分の2
 * https://www.kyoukaikenpo.or.jp/benefit/childbirth/001/index.html
 * https://www.kyoukaikenpo.or.jp/g6/cat620/r307/
 */
export const HEALTH_ALLOWANCE = {
  rate: 2 / 3,
  maternityDaysBefore: 42,
  maternityDaysAfter: 56,
  /** 傷病手当金を受け取れる月数。1年目、2年目 */
  sicknessMonths: [12, 6],
} as const;

/** 出産育児一時金 https://www.kyoukaikenpo.or.jp/benefit/childbirth/002/index.html */
export const BIRTH_LUMP_SUM = 50;

/**
 * 育児休業などの給付。上限は2026年8月から（1か月あたり）。毎年8月に変わる
 * https://www.mhlw.go.jp/content/001728499.pdf
 */
export const CHILDCARE_BENEFIT = {
  firstMonths: 6,
  firstRate: 0.67,
  firstCap: 33.2454,
  laterRate: 0.5,
  laterCap: 24.81,
  /** 子どもがこの月数になるまで */
  untilMonths: 12,
  /** 夫婦とも14日以上休んだときの上乗せ（出生後休業支援給付）。28日分まで */
  bothRate: 0.13,
  bothDays: 28,
  bothCap: 6.0205,
  /** 上乗せに必要な休みの長さ（月） */
  bothMinimumMonths: 0.5,
  /** 育児時短就業給付。子どもが2歳になるまで */
  shortTimeRate: 0.1,
  shortTimeCap: 48.4121,
  shortTimeUntil: 2,
} as const;

/** 児童手当（年額） https://www.cfa.go.jp/policies/kokoseido/jidouteate/annai/ */
export const CHILD_ALLOWANCE = {
  under3: 18,
  from3: 12,
  third: 36,
  until: 18,
  /** 何人目かを数えるときに含める子どもの年齢 */
  countUntil: 22,
} as const;

// ---- 教育費（年額） ----

/**
 * 高校まで。令和7年度の「子供の学習費調査」の学習費総額
 * https://www.mext.go.jp/content/20261223-mxt_chousa01-000054245_1.pdf
 */
export const SCHOOL_COST = {
  kindergartenPrivate: 39.8,
  elementaryPublic: 38.6,
  juniorPublic: 56.4,
  juniorPrivate: 181.4,
  highPublic: 59.6,
  highPrivate: 120.9,
} as const;

/**
 * 大学。私立は令和7年度の平均で、授業料・施設設備費・実験実習料・その他の合計と、入学料
 * https://www.mext.go.jp/a_menu/koutou/shinkou/07021403/1412031_00006.htm
 * 国公立は国立大学の標準額（授業料535,800円、入学料282,000円）
 * https://www.kyoto-u.ac.jp/uni_int/kitei/reiki_honbun/w002RG00000953.html
 */
export const UNIVERSITY_COST = {
  national: { yearly: 53.6, entrance: 28.2 },
  private: { yearly: 126.7, entrance: 24 },
} as const;
