import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { AppText, Chip, Tap } from '@/components/ui';
import { colors, radius, spacing } from '@/constants/theme';
import { formatCurrency } from '@/lib/format';
import { forecastAssets, roundToMan, type AssetPlan } from '@/lib/simulation/assets';
import { chartTicks, formatCount, formatMan, formatYears } from '@/lib/simulation/display';
import { AVERAGE_MONTHS, cutRange } from '@/lib/simulation/records';
import { Segments, StepperRow, YenRow } from './controls';
import { ChartGrid, Columns, LegendBox, LegendRow, ResultHeading, cardStyle } from './parts';
import type { SimulationProps } from './SimulationScreen';
import { Slider } from './Slider';

const PERIODS = [1, 5, 10, 20].map((years) => ({ value: years, label: `${years}年後` }));
const CUT_TO = [
  { value: 'saving', label: '貯金する' },
  { value: 'investment', label: '積み立てる' },
] as const;

/** 家計全体。今の貯金と積み立てを続けたときの資産 */
export function Household({ plan, edit, averages, conditions }: SimulationProps) {
  const [years, setYears] = useState(10);
  const [months, setMonths] = useState(120);
  const { shared, household } = plan;

  const category = averages.categories.find((c) => c.id === household.cutCategoryId) ?? averages.categories[0];
  const range = cutRange(category?.average ?? 0);
  // 記録が変わって平均が下がったら、減らせる額もそこまでにする
  const cut = category?.id === household.cutCategoryId ? Math.min(household.cutAmount, range.max) : 0;

  const entered = shared.deposit !== null && shared.cash !== null && shared.investment !== null;
  const now = { cash: (shared.deposit ?? 0) + (shared.cash ?? 0), investment: shared.investment ?? 0 };
  const assets: AssetPlan = {
    ...now,
    monthlySaving: shared.monthlySaving ?? averages.saving,
    monthlyInvestment: shared.monthlyInvestment ?? averages.investment,
    annualReturn: shared.returnPercent,
    cutback: { amount: cut, to: household.cutTo },
  };
  const forecast = forecastAssets(assets, months);
  const man = roundToMan(forecast);
  const when = formatYears(months);
  const returns = [...new Set([0, shared.returnPercent, 5])].sort((a, b) => a - b);

  const results = !entered ? (
    <View style={cardStyle}>
      <AppText variant="title" heading={2} style={{ fontSize: 20, lineHeight: 28 }}>
        今の預金、現金、投資額を入れてください
      </AppText>
      <AppText variant="body" color="body" style={{ marginTop: spacing.xs }}>
        3つとも入れると、1年後から20年後までの資産の目安が出ます。ないものは0と入れてください。
      </AppText>
    </View>
  ) : (
    <>
      <Segments
        label="何年後を見るか"
        options={PERIODS}
        value={years}
        onChange={(value) => {
          setYears(value);
          setMonths(value * 12);
        }}
      />
      <View style={cardStyle}>
        <ResultHeading
          lead={`${when}の資産（目安）`}
          figure={`約${formatCount(man.total)}`}
          unit="万円"
          sub={`今は${formatMan(now.cash + now.investment)}万円`}
        />
        <AssetBars plan={assets} years={years} selected={months} onSelect={setMonths} />
        <View style={{ marginTop: 10, gap: 6 }}>
          <LegendRow
            mark={<LegendBox color={colors.futureCutback} />}
            label="見直しで増える分"
            value={`${formatCount(man.cutback)}万円`}
          />
          <LegendRow
            mark={<LegendBox color={colors.futureInvestment} />}
            label="投資（元本と増えた分）"
            value={`${formatCount(man.investment)}万円`}
          />
          <LegendRow
            mark={<LegendBox color={colors.futureCash} />}
            label="預金と現金"
            value={`${formatCount(man.cash)}万円`}
          />
        </View>
        {forecast.cash < 0 ? (
          <AppText color="body" style={styles.small}>
            預金と現金は、{when}には足りなくなる計算です。マイナスの分は、グラフの棒には出していません。
          </AppText>
        ) : null}
      </View>
      {category ? (
        <View style={styles.cut}>
          <AppText variant="section" heading={2}>
            毎月の支出を減らしたら
          </AppText>
          <View role="group" aria-label="減らす支出" style={styles.chips}>
            {averages.categories.map((c) => (
              <Chip
                key={c.id}
                label={c.name}
                selected={c.id === category.id}
                onPress={() => edit('household', { cutCategoryId: c.id, cutAmount: cutRange(c.average).initial })}
              />
            ))}
          </View>
          <View style={styles.cutAmount}>
            <AppText variant="label">減らす額（月）</AppText>
            <AppText strong style={{ fontSize: 20, lineHeight: 28 }}>
              {formatCurrency(cut)}
            </AppText>
          </View>
          <Slider
            label="減らす額（月）"
            value={cut}
            min={0}
            max={range.max}
            step={range.step}
            valueText={`${formatCount(cut)}円`}
            onChange={(cutAmount) => edit('household', { cutCategoryId: category.id, cutAmount })}
          />
          <View style={styles.between}>
            <AppText variant="caption" color="body">
              ¥0
            </AppText>
            <AppText variant="caption" color="body" style={{ flexShrink: 1 }}>
              {category.name}の月平均 {formatCurrency(category.average)}
            </AppText>
          </View>
          <AppText variant="label" style={{ marginTop: 14, marginBottom: 6 }}>
            減らした分の行き先
          </AppText>
          <Segments
            label="減らした分の行き先"
            options={CUT_TO}
            value={household.cutTo}
            onChange={(cutTo) => edit('household', { cutTo })}
            framed
          />
          <View aria-live="polite" style={styles.cutResult}>
            <AppText variant="body">
              {when}には <AppText style={styles.cutFigure}>約{formatCount(man.cutback)}万円</AppText> 多くなります。
            </AppText>
            <AppText color="body" style={{ fontSize: 13, lineHeight: 20 }}>
              減らした合計は{formatMan(cut * months)}万円。
              {household.cutTo === 'investment'
                ? `残りは年${shared.returnPercent}%で増えたと仮定した分です。`
                : '利息は入れていません。'}
            </AppText>
          </View>
        </View>
      ) : null}
    </>
  );

  return (
    <Columns
      results={results}
      conditions={
        <>
          {conditions(
            '試算の条件',
            <>
              <YenRow
                label="今の預金"
                note="銀行の口座"
                value={shared.deposit}
                onChange={(deposit) => edit('shared', { deposit })}
              />
              <YenRow
                label="今の現金"
                note="手元のお金"
                value={shared.cash}
                onChange={(cash) => edit('shared', { cash })}
              />
              <YenRow
                label="今の投資額"
                note="自分で入力"
                value={shared.investment}
                onChange={(investment) => edit('shared', { investment })}
              />
              <YenRow
                label="毎月の貯金"
                note={averageNote(shared.monthlySaving, averages.months, '（投資を除く）')}
                value={assets.monthlySaving}
                signed
                onChange={(monthlySaving) => edit('shared', { monthlySaving })}
              />
              <InvestmentRow shared={shared} edit={edit} averages={averages} />
              <ReturnRow label="投資の利回り" shared={shared} edit={edit} />
            </>,
          )}
          {entered ? (
            <View style={[cardStyle, { paddingTop: 14, paddingHorizontal: 16, paddingBottom: 14 }]}>
              <AppText variant="section" heading={2} style={{ marginBottom: spacing.xs }}>
                利回りが変わると
              </AppText>
              {returns.map((percent) => (
                <View key={percent} style={styles.return}>
                  <AppText color="body">
                    年{percent}%{percent === shared.returnPercent ? '（今の条件）' : ''}
                  </AppText>
                  <AppText variant="item">
                    約{formatMan(forecastAssets({ ...assets, annualReturn: percent }, months).total)}万円
                  </AppText>
                </View>
              ))}
            </View>
          ) : null}
          <AppText color="body" style={{ fontSize: 13, lineHeight: 20 }}>
            毎月同じ額が続くとして計算した目安です。投資は元本を下回ることがあり、税金、手数料、物価の変化は入れていません。
          </AppText>
        </>
      }
    />
  );
}

/** 記録の平均を使う欄の説明。自分で入れた額なら、平均に戻す方法を出す */
function averageNote(own: number | null, months: number, suffix = '') {
  if (own !== null) return '自分で入力。空にすると記録の平均';
  if (months === 0) return 'まだ記録がありません';
  return months === AVERAGE_MONTHS ? `12か月の平均${suffix}` : `記録から。${months}か月の平均${suffix}`;
}

type RowProps = { shared: SimulationProps['plan']['shared']; edit: SimulationProps['edit'] };

/** 毎月の積み立て。資産運用でも使う */
export function InvestmentRow({ shared, edit, averages }: RowProps & Pick<SimulationProps, 'averages'>) {
  return (
    <YenRow
      label="毎月の積み立て"
      note={
        shared.monthlyInvestment === null && averages.months === AVERAGE_MONTHS
          ? '「投資」の記録から'
          : averageNote(shared.monthlyInvestment, averages.months)
      }
      value={shared.monthlyInvestment ?? averages.investment}
      onChange={(monthlyInvestment) => edit('shared', { monthlyInvestment })}
    />
  );
}

export function ReturnRow({ label, shared, edit }: RowProps & { label: string }) {
  return (
    <StepperRow
      label={label}
      note="年率。仮の数字"
      value={shared.returnPercent}
      min={0}
      max={10}
      step={0.5}
      unit="%"
      onChange={(returnPercent) => edit('shared', { returnPercent })}
    />
  );
}

const PLOT_HEIGHT = 150;
const BAR_HEIGHT = 142;
const LABEL_HEIGHT = 26;

type BarsProps = { plan: AssetPlan; years: number; selected: number; onSelect: (months: number) => void };

/** 資産の積み上げ棒グラフ。1年なら月ごと、それより長ければ年ごと */
function AssetBars({ plan, years, selected, onSelect }: BarsProps) {
  const unit = years === 1 ? 1 : 12;
  const bars = Array.from({ length: years === 1 ? 12 : years }, (_, i) => {
    const months = (i + 1) * unit;
    const { total, ...parts } = forecastAssets(plan, months);
    return { number: i + 1, months, total, parts };
  });
  // マイナスの分は棒にできない
  const height = (parts: (typeof bars)[number]['parts']) =>
    Object.values(parts).reduce((sum, value) => sum + Math.max(0, value), 0);
  const top = Math.max(...bars.map((bar) => height(bar.parts)), 1);
  const scale = BAR_HEIGHT / top;
  const width = years === 5 ? 28 : years === 20 ? 9 : 16;

  return (
    <View style={styles.chart}>
      <ChartGrid ticks={chartTicks(top)} bottom={LABEL_HEIGHT} scale={scale} />
      <View role="group" aria-label="資産の推移" style={styles.bars}>
        {bars.map(({ number, months, total, parts }) => {
          const on = months === selected;
          const labelled = years !== 20 || number === 1 || number % 5 === 0;
          const part = (value: number, color: string) => (
            <View style={{ height: Math.max(0, Math.round(value * scale)), backgroundColor: color }} />
          );
          return (
            <Tap
              key={months}
              label={`${formatYears(months)} 約${formatMan(total)}万円`}
              selected={on}
              onPress={() => onSelect(months)}
              style={styles.slot}>
              <View style={[styles.bar, { width, opacity: on ? 1 : 0.5 }]}>
                {part(parts.cutback, colors.futureCutback)}
                {part(parts.investment, colors.futureInvestment)}
                {part(parts.cash, colors.futureCash)}
              </View>
              <AppText variant="caption" color={on ? 'ink' : 'muted'} strong={on} style={styles.barLabel}>
                {labelled ? number : ''}
              </AppText>
            </Tap>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  small: { marginTop: 10, fontSize: 13, lineHeight: 20 },
  cut: { backgroundColor: colors.group, borderRadius: radius.card, padding: 16 },
  chips: { marginTop: 10, flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  cutAmount: { marginTop: 14, flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: 12 },
  between: { flexDirection: 'row', justifyContent: 'space-between', gap: 12 },
  cutResult: { marginTop: 14, paddingTop: 12, borderTopWidth: 1, borderTopColor: colors.line },
  cutFigure: { fontSize: 20, fontWeight: '600' },
  return: {
    minHeight: 40,
    borderTopWidth: 1,
    borderTopColor: colors.line,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  chart: { marginTop: 22, height: PLOT_HEIGHT + LABEL_HEIGHT },
  bars: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 50, flexDirection: 'row' },
  slot: { flex: 1, minWidth: 0, alignItems: 'center', justifyContent: 'flex-end' },
  bar: { gap: 1, borderTopLeftRadius: 3, borderTopRightRadius: 3, overflow: 'hidden' },
  // 棒が20本あると1本分の幅より広いので、はみ出させる
  barLabel: { width: 28, textAlign: 'center', height: LABEL_HEIGHT, lineHeight: LABEL_HEIGHT },
});
