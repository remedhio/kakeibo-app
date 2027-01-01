import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { AppText } from '@/components/ui';
import { colors, radius, spacing } from '@/constants/theme';
import { useIsWide } from '@/hooks/useIsCompact';
import type { ChartTick } from '@/lib/simulation/display';

/** PC版では、左に結果、右に条件を並べる。狭ければ条件が下に回る */
export function Columns({ results, conditions }: { results: ReactNode; conditions: ReactNode }) {
  const wide = useIsWide();
  if (!wide) {
    return (
      <>
        {results}
        {conditions}
      </>
    );
  }
  return (
    <View style={styles.columns}>
      <View style={[styles.column, { flexGrow: 999, flexBasis: 460 }]}>{results}</View>
      <View style={[styles.column, { flexGrow: 1, flexBasis: 340 }]}>{conditions}</View>
    </View>
  );
}

/** 結果の見出しと、大きな数字 */
export function ResultHeading({ lead, figure, unit, sub }: { lead: string; figure: string; unit: string; sub: string }) {
  return (
    <View>
      <AppText color="body">{lead}</AppText>
      <AppText variant="figure" aria-live="polite" style={{ marginTop: 4, letterSpacing: -1 }}>
        {figure}
        <AppText variant="figure" style={styles.unit}>
          {unit}
        </AppText>
      </AppText>
      <AppText color="body">{sub}</AppText>
    </View>
  );
}

export function LegendRow({ mark, label, value }: { mark: ReactNode; label: string; value: string }) {
  return (
    <View style={styles.legend}>
      {mark}
      <AppText color="body" style={{ flex: 1, minWidth: 0 }}>
        {label}
      </AppText>
      <AppText variant="label">{value}</AppText>
    </View>
  );
}

export function LegendBox({ color, width = 10 }: { color: string; width?: number }) {
  return <View style={{ width, height: 10, borderRadius: 3, backgroundColor: color }} />;
}

/** グラフの線の見本 */
export function LegendLine({ color, dashed }: { color: string; dashed?: boolean }) {
  return (
    <Svg width={16} height={10} viewBox="0 0 16 10" aria-hidden>
      <Path d="M0 5h16" stroke={color} strokeWidth={2.5} strokeDasharray={dashed ? '4 3' : undefined} />
    </Svg>
  );
}

/** 左に項目、右に金額 */
export function AmountRow({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <View style={styles.amount}>
      <AppText color={strong ? 'ink' : 'body'} strong={strong}>
        {label}
      </AppText>
      <AppText color={strong ? 'ink' : 'body'} strong={strong} style={styles.amountValue}>
        {value}
      </AppText>
    </View>
  );
}

/** グラフの横線と目盛り。金額は、グラフの読み上げと下の一覧で伝える */
export function ChartGrid({ ticks, bottom, scale }: { ticks: ChartTick[]; bottom: number; scale: number }) {
  return (
    <View aria-hidden style={StyleSheet.absoluteFill}>
      {ticks.map((tick) => (
        <View
          key={tick.value}
          style={[
            styles.grid,
            { bottom: bottom + tick.value * scale },
            tick.value === 0 && { borderTopColor: colors.chartBaseline },
          ]}>
          <AppText variant="caption" color="muted" style={styles.tick}>
            {tick.label}
          </AppText>
        </View>
      ))}
    </View>
  );
}

export const cardStyle = {
  borderWidth: 1,
  borderColor: colors.line,
  borderRadius: radius.card,
  backgroundColor: colors.surface,
  paddingTop: 16,
  paddingHorizontal: 20,
  paddingBottom: 18,
} as const;

const styles = StyleSheet.create({
  columns: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-start', gap: spacing.lg },
  column: { flexShrink: 1, minWidth: 0, gap: spacing.base },
  unit: { fontSize: 22, letterSpacing: 0 },
  // 大きい額で1行に入らないときは、金額を次の行に回す
  amount: { flexDirection: 'row', flexWrap: 'wrap', columnGap: spacing.xs, paddingVertical: 3 },
  amountValue: { marginLeft: 'auto' },
  legend: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  grid: { position: 'absolute', left: 0, right: 0, borderTopWidth: 1, borderTopColor: colors.line },
  tick: { position: 'absolute', left: 0, top: -9, paddingRight: 6, backgroundColor: colors.surface },
});
