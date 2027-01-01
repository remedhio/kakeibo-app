import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { chartTicks, formatCount } from '@/lib/simulation/display';
import type { LifeYear } from '@/lib/simulation/lifePlan';
import { Segments } from './controls';
import type { Money, MoneyProps } from './Life';
import { ChartGrid } from './parts';

const MONEY_OPTIONS = [
  { value: 'present', label: '今の価値で見る' },
  { value: 'nominal', label: 'そのときの金額' },
] as const;

export const MoneyToggle = ({ money, onMoney }: MoneyProps) => (
  <Segments label="金額の表し方" options={MONEY_OPTIONS} value={money} onChange={onMoney} />
);

/** 計算は今の価値で持っているので、そのときの金額にするときは物価を掛ける */
export const valueIn = (money: Money, year: LifeYear, value: number) =>
  money === 'present' ? value : value * year.priceLevel;

/** 万円の額。単位は付けない */
export const signedMan = (value: number) => `${value < -0.5 ? '−' : ''}${formatCount(Math.abs(value))}`;

export const PLOT = { width: 268, height: 170, left: 46, right: 2 } as const;

/** 万円の範囲 bottom〜top を、グラフの座標に直す */
export function lifeScale(count: number, bottom: number, top: number) {
  const perMan = PLOT.height / (top - bottom);
  const x = (index: number) => (index / Math.max(1, count - 1)) * PLOT.width;
  const y = (value: number) => (top - Math.max(value, bottom)) * perMan;
  const points = (values: number[]) => values.map((v, i) => `${x(i).toFixed(1)} ${y(v).toFixed(1)}`);
  return {
    x,
    line: (values: number[]) => `M${points(values).join('L')}`,
    area: (upper: number[], lower: number[]) =>
      `M${points(upper).join('L')}L${points(lower).reverse().join('L')}Z`,
    grid: (
      <View style={styles.grid}>
        <ChartGrid ticks={chartTicks(top * 10000, bottom * 10000)} bottom={-bottom * perMan} scale={perMan / 10000} />
      </View>
    ),
  };
}

export const ChartPlot = ({ label, children }: { label: string; children: ReactNode }) => (
  <View role="img" aria-label={label} style={styles.plot}>
    {children}
  </View>
);

const styles = StyleSheet.create({
  grid: { position: 'absolute', top: 0, left: 0, right: 0, height: PLOT.height },
  plot: { position: 'absolute', top: 0, left: PLOT.left, right: PLOT.right, height: PLOT.height },
});
