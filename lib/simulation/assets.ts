// 家計全体の試算。金額の単位は円

/** 年率（%）を月の利率に直す */
export const monthlyRate = (annualPercent: number) => Math.pow(1 + annualPercent / 100, 1 / 12) - 1;

/** 元本1円が months か月後にいくらになるかと、毎月1円ずつ月末に積み立てた合計 */
export function compound(annualPercent: number, months: number): { principal: number; monthly: number } {
  const rate = monthlyRate(annualPercent);
  const principal = Math.pow(1 + rate, months);
  return { principal, monthly: rate ? (principal - 1) / rate : months };
}

export type AssetPlan = {
  /** 今の預金と現金 */
  cash: number;
  /** 今の投資額 */
  investment: number;
  /** 毎月の貯金。投資を除く。マイナスもある */
  monthlySaving: number;
  /** 毎月の積み立て */
  monthlyInvestment: number;
  /** 投資の利回り（年率、%） */
  annualReturn: number;
  /** 支出を見直して毎月浮く額と、その回し先 */
  cutback: { amount: number; to: 'saving' | 'investment' };
};

export type AssetForecast = { cash: number; investment: number; cutback: number; total: number };

/** months か月後の資産。預金に利息は付けない */
export function forecastAssets(plan: AssetPlan, months: number): AssetForecast {
  const growth = compound(plan.annualReturn, months);
  const cash = plan.cash + plan.monthlySaving * months;
  const investment = plan.investment * growth.principal + plan.monthlyInvestment * growth.monthly;
  const cutback = plan.cutback.amount * (plan.cutback.to === 'investment' ? growth.monthly : months);
  return { cash, investment, cutback, total: cash + investment + cutback };
}

/** 表示用に万円へ丸める。内訳の合計が total と合うように、端数は投資に寄せる */
export function roundToMan(forecast: AssetForecast): AssetForecast {
  const man = (yen: number) => Math.round(yen / 10000);
  const [total, cash, cutback] = [forecast.total, forecast.cash, forecast.cutback].map(man);
  return { cash, investment: total - cash - cutback, cutback, total };
}
