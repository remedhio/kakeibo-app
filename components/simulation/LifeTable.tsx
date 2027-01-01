import { Platform, StyleSheet, View, type ViewStyle } from 'react-native';
import { AppText } from '@/components/ui';
import { colors } from '@/constants/theme';
import type { LifeYear } from '@/lib/simulation/lifePlan';
import type { MoneyProps } from './Life';
import { MoneyToggle, signedMan, valueIn } from './lifeParts';
import { cardStyle } from './parts';

type Props = MoneyProps & { years: LifeYear[] };

const COLUMNS = ['入る', '使う', '差額', '資産'];

/** 年の表。単位は万円 */
export function LifeTable({ years, money, onMoney }: Props) {
  return (
    <>
      <MoneyToggle money={money} onMoney={onMoney} />
      <View style={[cardStyle, styles.card]}>
        <View role="table" aria-label="年ごとの収入、支出、差額、資産（万円）">
          <View role="row" style={[styles.row, styles.head, STICKY]}>
            <AppText role="columnheader" variant="caption" color="body" style={styles.age}>
              年齢
            </AppText>
            {COLUMNS.map((title, i) => (
              <AppText key={title} role="columnheader" variant="caption" color="body" style={cellStyle(i)}>
                {title}
              </AppText>
            ))}
          </View>
          {years.map((year) => {
            const values = [year.income, year.expense, year.balance, year.total];
            return (
              <View key={year.age} role="row" style={styles.body}>
                <View role="rowheader" style={styles.age}>
                  <AppText variant="label">{year.age}歳</AppText>
                </View>
                {values.map((value, i) => (
                  <AppText
                    key={COLUMNS[i]}
                    role="cell"
                    strong={i === 3}
                    // 差額と資産は、足りないときに色でも知らせる
                    color={i >= 2 && value < -0.5 ? 'danger' : 'ink'}
                    style={cellStyle(i)}>
                    {signedMan(valueIn(money, year, value))}
                  </AppText>
                ))}
                {year.events.length ? (
                  <AppText role="cell" variant="caption" color="body" style={styles.events}>
                    {year.events.join('、')}
                  </AppText>
                ) : null}
              </View>
            );
          })}
        </View>
      </View>
      <AppText color="body" style={{ fontSize: 13, lineHeight: 20 }}>
        単位は万円です。資産は、その年の終わりの預金、投資、現金の合計です。
      </AppText>
    </>
  );
}

/** Web版では、表をスクロールしても見出しを上に残す */
const STICKY = Platform.select<object>({ web: { position: 'sticky', top: 0 }, default: {} }) as ViewStyle;

const cellStyle = (index: number) => [styles.cell, index === 3 && { flexGrow: 1.5 }];

const styles = StyleSheet.create({
  card: { paddingTop: 0, paddingHorizontal: 12, paddingBottom: 8 },
  row: { flexDirection: 'row', alignItems: 'center', columnGap: 6 },
  head: {
    zIndex: 1,
    minHeight: 44,
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.controlLine,
  },
  body: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'baseline',
    columnGap: 6,
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: colors.rowLine,
  },
  age: { width: 46 },
  cell: { flexGrow: 1, flexShrink: 1, flexBasis: 0, minWidth: 0, textAlign: 'right' },
  events: { width: '100%' },
});
