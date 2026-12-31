import { StyleSheet, View } from 'react-native';
import { AppText, Tap } from '@/components/ui';
import { colors } from '@/constants/theme';
import { formatCurrency, formatMonth, parseMonthValue } from '@/lib/format';
import { axisTicks, formatAxis } from '@/lib/trend';

type Props = {
  /** month は 'YYYY-MM' の古い順 */
  data: { month: string; amount: number }[];
  selected: string;
  onSelect: (month: string) => void;
};

const PLOT_HEIGHT = 150;
const LABEL_HEIGHT = 26;
const AXIS_WIDTH = 44;

/** 0円から始まる月ごとの棒グラフ */
export function MonthlyBars({ data, selected, onSelect }: Props) {
  const ticks = axisTicks(Math.max(...data.map((d) => d.amount)));
  const top = ticks[ticks.length - 1] || 1;
  const height = (amount: number) => (amount / top) * PLOT_HEIGHT;
  const first = parseMonthValue(data[0].month);
  const last = parseMonthValue(data[data.length - 1].month);

  return (
    <View style={{ marginTop: 20 }}>
      <View style={{ height: PLOT_HEIGHT + LABEL_HEIGHT }}>
        <View aria-hidden style={StyleSheet.absoluteFill}>
          {ticks.map((tick) => (
            <View
              key={tick}
              style={[
                styles.grid,
                { bottom: LABEL_HEIGHT + height(tick) },
                tick === 0 && { borderTopColor: colors.chartBaseline },
              ]}>
              <AppText variant="caption" color="muted" style={styles.tick}>
                {formatAxis(tick)}
              </AppText>
            </View>
          ))}
        </View>
        <View style={styles.bars}>
          {data.map(({ month, amount }) => {
            const on = month === selected;
            const date = parseMonthValue(month);
            return (
              <Tap
                key={month}
                label={`${formatMonth(date)} ${formatCurrency(amount)}`}
                selected={on}
                onPress={() => onSelect(month)}
                style={styles.slot}>
                <View
                  testID="bar"
                  style={[
                    styles.bar,
                    // 少額の月も、0円の月と見分けられるようにする
                    { height: amount > 0 ? Math.max(2, height(amount)) : 0 },
                    on && { backgroundColor: colors.chartSelectedMonth },
                  ]}
                />
                <AppText variant="caption" color={on ? 'ink' : 'muted'} strong={on} style={styles.month}>
                  {date.getMonth() + 1}
                </AppText>
              </Tap>
            );
          })}
        </View>
      </View>
      <AppText variant="caption" color="muted" style={{ textAlign: 'right' }}>
        {first.getFullYear() === last.getFullYear()
          ? `${first.getFullYear()}年（月）`
          : `${formatMonth(first)}〜${formatMonth(last)}`}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  grid: { position: 'absolute', left: 0, right: 0, borderTopWidth: 1, borderTopColor: colors.line },
  tick: {
    position: 'absolute',
    left: 0,
    top: -10,
    width: AXIS_WIDTH - 6,
    paddingRight: 4,
    textAlign: 'right',
    backgroundColor: colors.surface,
  },
  bars: { position: 'absolute', top: 0, right: 0, bottom: 0, left: AXIS_WIDTH, flexDirection: 'row' },
  slot: { flex: 1, minWidth: 0, alignItems: 'center', justifyContent: 'flex-end' },
  bar: { width: 14, borderTopLeftRadius: 4, borderTopRightRadius: 4, backgroundColor: colors.chartMonth },
  month: { height: LABEL_HEIGHT, lineHeight: LABEL_HEIGHT },
});
