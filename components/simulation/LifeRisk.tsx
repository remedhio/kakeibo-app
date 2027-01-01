import { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { AppText } from '@/components/ui';
import { colors } from '@/constants/theme';
import { formatCount } from '@/lib/simulation/display';
import { LIVING_AFTER_DEATH_PERCENT } from '@/lib/simulation/lifeData';
import {
  extraBenefitNeeded,
  firstShortage,
  simulateLifePlan,
  type LifePlan,
  type LifeYear,
  type Risk,
} from '@/lib/simulation/lifePlan';
import { Segments, StepperRow } from './controls';
import type { MoneyProps } from './Life';
import { ChartPlot, MoneyToggle, PLOT, lifeScale, signedMan, valueIn } from './lifeParts';
import { AmountRow, LegendLine, cardStyle } from './parts';

type Props = MoneyProps & { plan: LifePlan; years: LifeYear[] };

const RISKS: { value: Risk['kind']; label: string }[] = [
  { value: 'selfDeath', label: '自分が死亡' },
  { value: 'partnerDeath', label: '配偶者が死亡' },
  { value: 'sickness', label: '病気で休む' },
];
const VERBS: [string, string] = ['減らす', '増やす'];

/** もしも。亡くなったときと、病気で働けないときに足りるか */
export function LifeRisk({ plan, years, money, onMoney }: Props) {
  const [picked, setPicked] = useState<Risk['kind']>('selfDeath');
  const [pickedAge, setAge] = useState(45);
  const [sickYears, setSickYears] = useState(2);

  const married = plan.partner === 'married';
  // ひとりなら、遺される人がいないので、病気のときだけを見る
  const kind = married ? picked : 'sickness';
  const sick = kind === 'sickness';
  const age = Math.min(Math.max(plan.age, pickedAge), Math.max(plan.age, plan.endAge - 1));

  const { after, needed } = useMemo(() => {
    const risk: Risk = kind === 'sickness' ? { kind, age, years: sickYears } : { kind, age };
    return {
      after: simulateLifePlan(plan, { risk }),
      needed: risk.kind === 'sickness' ? 0 : extraBenefitNeeded(plan, risk),
    };
  }, [plan, kind, age, sickYears]);

  const show = (year: LifeYear, value: number) => `${signedMan(valueIn(money, year, value))}万円`;
  const start = after[age - plan.age];
  const next = after[Math.min(after.length - 1, start.index + 1)];
  const last = after[after.length - 1];
  const lowest = after.reduce((a, y) => (y.total < a.total ? y : a));
  const shortage = firstShortage(after, age);
  const shortageAt = shortage
    ? kind === 'selfDeath'
      ? `配偶者が${plan.partnerAge + shortage.index}歳`
      : `自分が${shortage.age}歳`
    : '';

  const result = !shortage
    ? '今の貯えと備えで足りる計算です。'
    : sick
      ? 'この条件では、貯えと給付だけでは足りない計算です。'
      : needed === null
        ? '死亡保険金だけでは足りない計算です。'
        : `死亡保険金があと約${formatCount(needed)}万円あれば足りる計算です。`;

  const incomes = (
    sick
      ? [
          { label: '傷病手当金など（1年目）', year: start, value: start.sicknessBenefit },
          { label: '同じく2年目', year: next, value: sickYears > 1 ? next.sicknessBenefit : 0 },
        ]
      : [
          {
            label: `死亡保険金など${money === 'present' ? '（今の価値）' : ''}`,
            year: start,
            value: start.deathPayout,
          },
          { label: '遺族年金（1年目）', year: start, value: start.survivorPension },
          { label: '児童手当（1年目）', year: start, value: start.childAllowance },
        ]
  ).filter((item) => item.value >= 0.5);

  return (
    <>
      <View style={[cardStyle, styles.card, { paddingBottom: 4 }]}>
        <AppText variant="section" heading={2} style={{ marginBottom: 8 }}>
          もしものとき、お金は足りるか
        </AppText>
        {married ? (
          <View style={{ marginBottom: 8 }}>
            <Segments label="起きること" options={RISKS} value={kind} onChange={setPicked} />
          </View>
        ) : null}
        <StepperRow
          label={married ? '自分が何歳のとき' : '病気で休むのは何歳のとき'}
          unit="歳"
          min={plan.age}
          max={Math.max(plan.age, plan.endAge - 1)}
          step={1}
          verbs={VERBS}
          value={age}
          onChange={setAge}
        />
        {sick ? (
          <StepperRow
            label="働けない期間"
            unit="年"
            min={1}
            max={10}
            step={1}
            verbs={VERBS}
            value={sickYears}
            onChange={setSickYears}
          />
        ) : null}
      </View>

      <View style={cardStyle}>
        <AppText color="body">
          {sick
            ? `${age}歳から${sickYears}年働けないと`
            : `${age}歳で${kind === 'selfDeath' ? '自分' : '配偶者'}が亡くなると`}
        </AppText>
        <AppText variant="figure" aria-live="polite" style={styles.figure}>
          {shortage ? `${shortageAt}で不足` : '最後まで足ります'}
        </AppText>
        <AppText color="body">
          {shortage
            ? `最大で約${show(lowest, -lowest.total)}足りません`
            : `${plan.endAge}歳の年に約${show(last, last.total)}残る計算`}
        </AppText>
        <CompareChart before={years} after={after} at={start.index} money={money} />
        <View aria-hidden style={styles.axis}>
          <AppText variant="caption" color="muted">
            {plan.age}歳
          </AppText>
          <AppText variant="caption" color="muted">
            {plan.endAge}歳
          </AppText>
        </View>
        <View style={styles.legend}>
          <View style={styles.legendItem}>
            <LegendLine color={colors.futureCutback} />
            <AppText color="body">起きた場合</AppText>
          </View>
          <View style={styles.legendItem}>
            <LegendLine color={colors.futurePaidIn} dashed />
            <AppText color="body">何もない場合</AppText>
          </View>
        </View>
        <AppText variant="body" aria-live="polite" style={styles.result}>
          {result}
        </AppText>
      </View>

      <View style={[cardStyle, styles.card]}>
        <AppText variant="section" heading={2} style={{ marginBottom: 6 }}>
          入ってくるお金
        </AppText>
        {incomes.map(({ label, year, value }) => (
          <AmountRow key={label} label={label} value={show(year, value)} />
        ))}
        {incomes.length ? null : <AppText color="body">この条件では、受け取れるお金はありません。</AppText>}
        <AppText color="body" style={{ marginTop: 8, fontSize: 13, lineHeight: 20 }}>
          {sick
            ? '傷病手当金は、給料のおよそ3分の2を1年6か月まで受け取る計算です。障害年金は入れていません。'
            : `遺族年金は2028年4月からのしくみで計算しています。子どもが18歳になった後、または子どもがいない60歳未満の人は、5年間だけ受け取るとしています。収入が少ない人は続けて受け取れることがあります。亡くなった後の生活費は、それまでの${LIVING_AFTER_DEATH_PERCENT}%と仮定しています。`}
        </AppText>
      </View>
      <MoneyToggle money={money} onMoney={onMoney} />
    </>
  );
}

type ChartProps = { before: LifeYear[]; after: LifeYear[]; at: number; money: MoneyProps['money'] };

function CompareChart({ before, after, at, money }: ChartProps) {
  const totals = (years: LifeYear[]) => years.map((y) => valueIn(money, y, y.total));
  const [a, b] = [totals(before), totals(after)];
  const scale = lifeScale(before.length, Math.min(0, ...a, ...b), Math.max(10, ...a, ...b));
  return (
    <View style={styles.chart}>
      {scale.grid}
      <ChartPlot label="何も起きない場合と、起きた場合の資産の比較">
        <Svg
          width="100%"
          height={PLOT.height}
          viewBox={`0 0 ${PLOT.width} ${PLOT.height}`}
          preserveAspectRatio="none"
          style={[{ overflow: 'visible' }]}>
          <Path
            d={`M${scale.x(at).toFixed(1)} -6V${PLOT.height + 2}`}
            stroke={colors.futureEvent}
            strokeWidth={1}
            vectorEffect="non-scaling-stroke"
          />
          <Path
            d={scale.line(a)}
            fill="none"
            stroke={colors.futurePaidIn}
            strokeWidth={2}
            strokeDasharray="4 4"
            vectorEffect="non-scaling-stroke"
          />
          <Path
            d={scale.line(b)}
            fill="none"
            stroke={colors.futureCutback}
            strokeWidth={2.5}
            strokeLinejoin="round"
            vectorEffect="non-scaling-stroke"
          />
        </Svg>
      </ChartPlot>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { paddingTop: 14, paddingHorizontal: 16, paddingBottom: 14 },
  figure: { marginTop: 4, fontSize: 30, lineHeight: 39, letterSpacing: -1 },
  chart: { marginTop: 22, height: 176 },
  axis: { marginLeft: PLOT.left, flexDirection: 'row', justifyContent: 'space-between' },
  legend: { marginTop: 8, flexDirection: 'row', flexWrap: 'wrap', gap: 16 },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  result: { marginTop: 12, paddingTop: 12, borderTopWidth: 1, borderTopColor: colors.line },
});
