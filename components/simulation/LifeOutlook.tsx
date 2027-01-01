import { useMemo, useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { AppText } from '@/components/ui';
import { colors, radius, spacing } from '@/constants/theme';
import { firstShortage, livingCostMargin, type LifePlan, type LifeYear } from '@/lib/simulation/lifePlan';
import type { MoneyProps } from './Life';
import { LifeLoan } from './LifeLoan';
import { ChartPlot, MoneyToggle, PLOT, lifeScale, signedMan, valueIn } from './lifeParts';
import { AmountRow, LegendBox, cardStyle } from './parts';
import { Slider } from './Slider';

type Props = MoneyProps & { plan: LifePlan; years: LifeYear[] };

const ASSETS = [
  { key: 'deposit', label: '預金', color: colors.futureCash },
  { key: 'investment', label: '投資', color: colors.futureInvestment },
  { key: 'cash', label: '現金', color: colors.futureHand },
] as const;

/** 見通し。お金が足りるかと、年ごとの内訳 */
export function LifeOutlook({ plan, years, money, onMoney }: Props) {
  const [age, setAge] = useState(65);
  const { endAge } = plan;
  const selected = Math.min(endAge, Math.max(plan.age, age));
  const current = years[selected - plan.age];
  const last = years[years.length - 1];
  const atRetire = years.find((y) => y.age === plan.retireAge) ?? years[0];
  const lowest = years.reduce((a, y) => (y.total < a.total ? y : a));
  const shortage = firstShortage(years);
  const show = (year: LifeYear, value: number) => `${signedMan(valueIn(money, year, value))}万円`;
  const advice = useMemo(() => adviceFor(plan, !!shortage), [plan, shortage]);

  const heading = shortage
    ? {
        lead: 'お金が足りなくなるのは',
        figure: `${shortage.age}歳`,
        sub: `${last.total >= -0.5 ? '一時的な不足' : 'その後も続く不足'}。最大で約${show(lowest, -lowest.total)}足りません`,
      }
    : {
        lead: 'お金は',
        figure: `${endAge}歳まで足ります`,
        sub: lowest.index
          ? `一番少ないのは${lowest.age}歳で${show(lowest, lowest.total)}`
          : `${endAge}歳の時点で約${show(last, last.total)}残る計算`,
      };

  const amounts = (items: [label: string, value: number][]) =>
    items
      .filter(([, value]) => Math.abs(value) >= 0.5)
      .map(([label, value]) => <AmountRow key={label} label={label} value={show(current, value)} />);

  return (
    <>
      <View style={cardStyle}>
        <AppText color="body">{heading.lead}</AppText>
        <AppText variant="figure" aria-live="polite" style={styles.figure}>
          {heading.figure}
        </AppText>
        <AppText color="body">{heading.sub}</AppText>

        <AssetChart
          years={years}
          money={money}
          selected={selected - plan.age}
          label={`${plan.age}歳から${endAge}歳までの資産。${shortage ? `${shortage.age}歳で足りなくなる` : '最後まで足りる'}`}>
          <Slider
            label="見る年齢"
            value={selected}
            min={plan.age}
            max={endAge}
            step={1}
            valueText={`${selected}歳、資産 ${show(current, current.total)}`}
            onChange={setAge}
          />
        </AssetChart>
        <View aria-hidden style={styles.axis}>
          <AppText variant="caption" color="muted">
            {plan.age}歳
          </AppText>
          <AppText variant="caption" color="muted">
            ●は大きな出来事のある年
          </AppText>
          <AppText variant="caption" color="muted">
            {endAge}歳
          </AppText>
        </View>

        <View aria-live="polite" style={styles.year}>
          <AppText variant="section" heading={2}>
            {selected}歳（{current.year}年）
          </AppText>
          {current.events.length ? <AppText variant="label">{current.events.join('、')}</AppText> : null}
          {current.ongoing.length ? (
            <AppText variant="caption" color="body">
              続いていること: {current.ongoing.join('、')}
            </AppText>
          ) : null}
          <View style={styles.assets}>
            {ASSETS.map(({ key, label, color }) => (
              <View key={key} style={{ flex: 1, minWidth: 0 }}>
                <View style={styles.assetName}>
                  <LegendBox color={color} />
                  <AppText color="body">{label}</AppText>
                </View>
                <AppText variant="label">{show(current, current[key])}</AppText>
              </View>
            ))}
          </View>
          <View style={styles.flows}>
            <View style={styles.flow}>
              <AmountRow strong label="手取り" value={show(current, current.income)} />
              {amounts([
                ['給料', current.wages],
                ['年金', current.pension],
                ['産休の手当', current.maternity],
                ['育休などの給付', current.childcare],
                ['出産一時金', current.birthGrant],
                ['児童手当', current.childAllowance],
                ['そのほかの収入', current.lumpSum],
              ])}
            </View>
            <View style={styles.flow}>
              <AmountRow strong label="支出" value={show(current, current.expense)} />
              {amounts([
                ['生活費', current.living],
                ['住まい', current.housing],
                ['教育', current.education],
                ['保険料', current.insurance],
                ['特別な支出', current.large],
              ])}
            </View>
          </View>
          <View style={styles.balance}>
            <AmountRow strong label="この年の差額" value={show(current, current.balance)} />
          </View>
        </View>
      </View>

      <View style={styles.advice}>
        <AppText variant="body">{advice}</AppText>
        <View style={styles.flows}>
          {[
            { title: `${atRetire.age}歳の資産`, year: atRetire },
            { title: `${endAge}歳の資産`, year: last },
          ].map(({ title, year }) => (
            <View key={title} style={styles.flow}>
              <AppText color="body">{title}</AppText>
              <AppText strong style={{ fontSize: 20, lineHeight: 30 }}>
                {show(year, year.total)}
              </AppText>
            </View>
          ))}
        </View>
      </View>
      <MoneyToggle money={money} onMoney={onMoney} />
      <LifeLoan plan={plan} years={years} />
    </>
  );
}

/** 増やせる額を探す上限。これより多くても足りるときは、上限までと伝える */
const MAX_MARGIN = 99.9;

function adviceFor(plan: LifePlan, short: boolean): string {
  const margin = livingCostMargin(plan);
  if (margin === null) {
    return '生活費を減らすだけでは足りません。働く期間、住まい、年金の受け取り方も見直しが必要です。';
  }
  if (short) return `今から生活費を月に約${formatMargin(-margin)}万円減らすと、${plan.endAge}歳まで足りる計算です。`;
  if (margin >= MAX_MARGIN) return `生活費が月に100万円増えても、${plan.endAge}歳まで足りる計算です。`;
  return `生活費が月に約${formatMargin(margin)}万円増えると、${plan.endAge}歳までにちょうど使い切る計算です。`;
}

const formatMargin = (value: number) => value.toLocaleString('ja-JP', { maximumFractionDigits: 1 });

type ChartProps = {
  years: LifeYear[];
  money: MoneyProps['money'];
  selected: number;
  label: string;
  /** 年齢を選ぶつまみ。グラフの横幅に合わせて下に置く */
  children: ReactNode;
};

/** 資産の積み上げ面グラフ。足りない分は0より下に赤で出す */
function AssetChart({ years, money, selected, label, children }: ChartProps) {
  const chart = useMemo(() => {
    const values = years.map((year) => {
      const at = (value: number) => valueIn(money, year, value);
      const investment = at(year.investment);
      const deposit = investment + Math.max(0, at(year.deposit));
      return { investment, deposit, cash: deposit + at(year.cash), short: Math.min(0, at(year.total)) };
    });
    const top = Math.max(...values.map((v) => v.cash), 10);
    const bottom = Math.min(...values.map((v) => v.short));
    const scale = lifeScale(years.length, bottom, top);
    const zero = values.map(() => 0);
    const pick = (key: keyof (typeof values)[number]) => values.map((v) => v[key]);
    return {
      scale,
      areas: [
        { color: colors.futureInvestment, d: scale.area(pick('investment'), zero) },
        { color: colors.futureCash, d: scale.area(pick('deposit'), pick('investment')) },
        { color: colors.futureHand, d: scale.area(pick('cash'), pick('deposit')) },
        { color: colors.futureShortage, d: scale.area(zero, pick('short')) },
      ],
    };
  }, [years, money]);
  const last = Math.max(1, years.length - 1);

  return (
    <View style={styles.chart}>
      {chart.scale.grid}
      <ChartPlot label={label}>
        <Svg
          width="100%"
          height={PLOT.height}
          viewBox={`0 0 ${PLOT.width} ${PLOT.height}`}
          preserveAspectRatio="none"
          style={[{ overflow: 'visible' }]}>
          {chart.areas.map(({ color, d }) => (
            <Path key={color} d={d} fill={color} />
          ))}
          <Path
            d={`M${chart.scale.x(selected).toFixed(1)} -6V${PLOT.height + 2}`}
            stroke={colors.ink}
            strokeWidth={1.5}
            vectorEffect="non-scaling-stroke"
          />
        </Svg>
      </ChartPlot>
      <View aria-hidden style={styles.marks}>
        {years.map((year) =>
          year.events.length ? (
            <View
              key={year.index}
              style={[
                styles.mark,
                { left: `${(year.index / last) * 100}%` },
                year.index === selected && { backgroundColor: colors.ink },
              ]}
            />
          ) : null,
        )}
      </View>
      <View style={styles.slider}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  figure: { marginTop: 4, fontSize: 34, lineHeight: 43, letterSpacing: -1 },
  chart: { marginTop: 22, height: 222 },
  marks: { position: 'absolute', top: 178, left: PLOT.left, right: PLOT.right, height: 6 },
  mark: { position: 'absolute', width: 6, height: 6, marginLeft: -3, borderRadius: 3, backgroundColor: colors.futureEvent },
  // つまみの丸の中心が、グラフの両端に合うように8pxずつ広げる
  slider: { position: 'absolute', top: 182, left: PLOT.left - 8, right: PLOT.right - 8 },
  axis: { marginLeft: 50, flexDirection: 'row', justifyContent: 'space-between' },
  year: { marginTop: 14, paddingTop: 14, borderTopWidth: 1, borderTopColor: colors.line },
  assets: { marginTop: spacing.xs, flexDirection: 'row', gap: spacing.sm },
  assetName: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  flows: { marginTop: 10, flexDirection: 'row', gap: 20 },
  flow: { flex: 1, minWidth: 0 },
  balance: { marginTop: 6, paddingTop: 6, borderTopWidth: 1, borderTopColor: colors.line },
  advice: {
    backgroundColor: colors.group,
    borderRadius: radius.card,
    paddingVertical: 14,
    paddingHorizontal: 16,
  },
});
