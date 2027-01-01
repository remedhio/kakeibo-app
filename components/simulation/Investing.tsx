import { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { AppText } from '@/components/ui';
import { colors, spacing } from '@/constants/theme';
import { chartTicks, formatCount, formatMan } from '@/lib/simulation/display';
import {
  MAX_YEARS,
  monthlyForGoal,
  monthsUntilEmpty,
  simulateInvestment,
  timesIn100,
  type InvestmentForecast,
} from '@/lib/simulation/investment';
import { Segments, YenRow } from './controls';
import { InvestmentRow, ReturnRow } from './Household';
import { ChartGrid, Columns, LegendBox, LegendRow, ResultHeading, cardStyle } from './parts';
import type { SimulationProps } from './SimulationScreen';
import { Slider } from './Slider';

type Mode = 'grow' | 'goal' | 'draw';
const MODES: { value: Mode; label: string }[] = [
  { value: 'grow', label: 'いくらになる' },
  { value: 'goal', label: '毎月いくら必要' },
  { value: 'draw', label: '何年もつ' },
];
const VOLATILITIES = [
  { value: 5, label: '小さめ' },
  { value: 10, label: '中くらい' },
  { value: 18, label: '大きめ' },
] as const;

/** 資産運用。値動きの幅を含めた試算 */
export function Investing({ plan, edit, averages, conditions }: SimulationProps) {
  const [mode, setMode] = useState<Mode>('grow');
  const { shared, investing } = plan;
  const draw = mode === 'draw';
  const years = draw ? MAX_YEARS : investing.years;
  const annualReturn = shared.returnPercent;
  const investment = shared.investment ?? 0;
  const saving = shared.monthlyInvestment ?? averages.investment;
  const needed = monthlyForGoal(investing.goal, investment, years, annualReturn);
  const start = draw ? investing.drawdownStart : investment;
  const monthly = draw ? -investing.drawdownMonthly : mode === 'goal' ? needed : saving;

  const forecast = useMemo(
    () => simulateInvestment({ start, monthly, years, annualReturn, volatility: investing.volatility }),
    [start, monthly, years, annualReturn, investing.volatility],
  );
  const { finals } = forecast;
  const paidIn = forecast.paidIn[years];
  const times = (matches: (value: number) => boolean) => `100回中およそ${timesIn100(finals, matches)}回です。`;

  const describe = () => {
    if (mode === 'goal') {
      return {
        lead: `${years}年で${formatMan(investing.goal)}万円にするには`,
        figure: `月${formatCount(needed)}`,
        unit: '円',
        sub:
          needed > saving
            ? `今の積み立てより ${formatCount(needed - saving)}円多い額です`
            : '今の積み立てで足りる計算です',
        chance: `この額を続けて目標に届いたのは、${times((v) => v >= investing.goal)}`,
      };
    }
    if (mode === 'draw') {
      const months = monthsUntilEmpty(investing.drawdownStart, investing.drawdownMonthly, annualReturn);
      const forever = months >= MAX_YEARS * 12;
      const rest = months % 12 ? `${months % 12}か月` : '';
      return {
        lead: `毎月${formatCount(investing.drawdownMonthly)}円ずつ使うと`,
        figure: forever ? `${MAX_YEARS}年以上` : `約${months < 12 ? months : Math.floor(months / 12)}`,
        unit: forever ? 'もつ' : months < 12 ? 'か月' : `年${rest}`,
        sub: '想定どおりに運用できた場合',
        chance: `${MAX_YEARS}年後もお金が残っていたのは、${times((v) => v > 0)}`,
      };
    }
    return {
      lead: `${years}年後の投資額（目安）`,
      figure: `約${formatMan(forecast.middle[years])}`,
      unit: '万円',
      sub: `入れたお金は${formatMan(paidIn)}万円`,
      chance: `入れたお金より少なく終わったのは、${times((v) => v < paidIn)}`,
    };
  };

  const atEnd = (values: number[]) =>
    draw && values[years] < 5000 ? '途中で使い切る' : `約${formatMan(values[years])}万円`;
  const { chance, ...heading } = describe();
  const ready = draw || shared.investment !== null;

  const results = (
    <>
      <Segments label="調べること" options={MODES} value={mode} onChange={setMode} />
      {ready ? (
        <View style={cardStyle}>
          <ResultHeading {...heading} />
          <RangeChart
            forecast={forecast}
            years={years}
            paidIn={!draw}
            label={`${years}年後。うまくいった場合${atEnd(forecast.high)}、想定どおりの場合${atEnd(forecast.middle)}、悪かった場合${atEnd(forecast.low)}`}
          />
          <View style={{ marginTop: 12, gap: 6 }}>
            <LegendRow
              mark={<LegendBox color={colors.futureRange} width={16} />}
              label="うまくいった場合"
              value={atEnd(forecast.high)}
            />
            <LegendRow
              mark={<LegendLine color={colors.futureMiddle} />}
              label="想定どおりの場合"
              value={atEnd(forecast.middle)}
            />
            <LegendRow
              mark={<LegendBox color={colors.futureRange} width={16} />}
              label="悪かった場合"
              value={atEnd(forecast.low)}
            />
            {draw ? null : (
              <LegendRow
                mark={<LegendLine color={colors.futurePaidIn} dashed />}
                label="入れたお金の合計"
                value={`${formatMan(paidIn)}万円`}
              />
            )}
          </View>
          <AppText style={styles.chance}>{chance}</AppText>
        </View>
      ) : (
        <View style={cardStyle}>
          <AppText variant="title" heading={2} style={{ fontSize: 20, lineHeight: 28 }}>
            今の投資額を入れてください
          </AppText>
          <AppText variant="body" color="body" style={{ marginTop: spacing.xs }}>
            入れると、将来の投資額の目安が出ます。まだ投資をしていないときは0と入れてください。
          </AppText>
        </View>
      )}
    </>
  );

  return (
    <Columns
      results={results}
      conditions={
        <>
          {conditions(
            '条件',
            <>
              {mode === 'goal' ? (
                <YenRow
                  label="目標の金額"
                  note="はじめは仮の数字"
                  value={investing.goal}
                  onChange={(goal) => edit('investing', { goal: goal ?? 0 })}
                />
              ) : null}
              {draw ? (
                <>
                  <YenRow
                    label="はじめの資産"
                    note="取り崩しを始めるとき。はじめは仮の数字"
                    value={investing.drawdownStart}
                    onChange={(value) => edit('investing', { drawdownStart: value ?? 0 })}
                  />
                  <YenRow
                    label="毎月使う額"
                    note="はじめは仮の数字"
                    value={investing.drawdownMonthly}
                    onChange={(value) => edit('investing', { drawdownMonthly: value ?? 0 })}
                  />
                </>
              ) : (
                <YenRow
                  label="今の投資額"
                  value={shared.investment}
                  onChange={(value) => edit('shared', { investment: value })}
                />
              )}
              {mode === 'grow' ? <InvestmentRow shared={shared} edit={edit} averages={averages} /> : null}
              {draw ? null : (
                <View style={styles.block}>
                  <View style={styles.years}>
                    <AppText variant="body">期間</AppText>
                    <AppText strong style={{ fontSize: 16 }}>
                      {investing.years}年
                    </AppText>
                  </View>
                  <Slider
                    label="期間"
                    value={investing.years}
                    min={1}
                    max={MAX_YEARS}
                    step={1}
                    valueText={`${investing.years}年`}
                    onChange={(value) => edit('investing', { years: value })}
                  />
                </View>
              )}
              <ReturnRow label="利回り" shared={shared} edit={edit} />
              <View style={[styles.block, { paddingBottom: spacing.xs }]}>
                <AppText variant="body" style={{ marginBottom: 6 }}>
                  値動きの大きさ
                </AppText>
                <Segments
                  label="値動きの大きさ"
                  options={VOLATILITIES}
                  value={investing.volatility}
                  onChange={(volatility) => edit('investing', { volatility })}
                />
                <AppText variant="caption" color="body" style={{ marginTop: 6 }}>
                  1年の値動きの幅を{investing.volatility}%と仮定。大きいほど、増え方も減り方も大きくなります。
                </AppText>
              </View>
            </>,
          )}
          <AppText color="body" style={{ fontSize: 13, lineHeight: 20 }}>
            値動きを変えた400通りの計算をもとにした目安です。「うまくいった」「悪かった」は、それぞれ10回に1回ほど起きる境目です。それより悪くなることもあります。投資は元本を下回ることがあり、税金、手数料、物価の変化は入れていません。
          </AppText>
        </>
      }
    />
  );
}

function LegendLine({ color, dashed }: { color: string; dashed?: boolean }) {
  return (
    <Svg width={16} height={10} viewBox="0 0 16 10" aria-hidden>
      <Path d="M0 5h16" stroke={color} strokeWidth={2.5} strokeDasharray={dashed ? '4 3' : undefined} />
    </Svg>
  );
}

const CHART_WIDTH = 262;
const CHART_HEIGHT = 160;
const LABEL_HEIGHT = 26;
const AXIS_WIDTH = 54;

type ChartProps = { forecast: InvestmentForecast; years: number; paidIn: boolean; label: string };

/** 悪かった場合から、うまくいった場合までの帯グラフ */
function RangeChart({ forecast, years, paidIn, label }: ChartProps) {
  const { high, low, middle } = forecast;
  const top = Math.max(...high, ...(paidIn ? forecast.paidIn : []), 1);
  const scale = (CHART_HEIGHT - 4) / top;
  const points = (values: number[]) =>
    values.map((v, i) => `${((i / years) * CHART_WIDTH).toFixed(1)} ${(CHART_HEIGHT - v * scale).toFixed(1)}`);
  const line = (values: number[]) => `M${points(values).join('L')}`;

  return (
    <View style={{ marginTop: 20, height: CHART_HEIGHT + LABEL_HEIGHT }}>
      <ChartGrid ticks={chartTicks(top)} bottom={LABEL_HEIGHT} scale={scale} />
      <View role="img" aria-label={label} style={styles.plot}>
        <Svg width="100%" height={CHART_HEIGHT} viewBox={`0 0 ${CHART_WIDTH} ${CHART_HEIGHT}`} preserveAspectRatio="none">
          <Path d={`${line(high)}L${points(low).reverse().join('L')}Z`} fill={colors.futureRange} fillOpacity={0.75} />
          {paidIn ? (
            <Path
              d={line(forecast.paidIn)}
              fill="none"
              stroke={colors.futurePaidIn}
              strokeWidth={2}
              strokeDasharray="4 4"
              vectorEffect="non-scaling-stroke"
            />
          ) : null}
          <Path
            d={line(middle)}
            fill="none"
            stroke={colors.futureMiddle}
            strokeWidth={2.5}
            strokeLinejoin="round"
            vectorEffect="non-scaling-stroke"
          />
        </Svg>
      </View>
      <View aria-hidden style={styles.axis}>
        {['今', years > 1 ? `${years / 2}年後` : '', `${years}年後`].map((text, i) => (
          <AppText key={i} variant="caption" color="muted">
            {text}
          </AppText>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  chance: { marginTop: 12, paddingTop: 12, borderTopWidth: 1, borderTopColor: colors.line },
  block: { borderTopWidth: 1, borderTopColor: colors.line, paddingTop: 12 },
  years: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' },
  plot: { position: 'absolute', top: 0, left: AXIS_WIDTH, right: 0, height: CHART_HEIGHT },
  axis: {
    position: 'absolute',
    left: AXIS_WIDTH,
    right: 0,
    bottom: 0,
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
});
