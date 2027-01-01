import { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import { AppText } from '@/components/ui';
import { colors, spacing } from '@/constants/theme';
import { formatCount } from '@/lib/simulation/display';
import type { LifePlan, LifeYear } from '@/lib/simulation/lifePlan';
import { birthSummary, currentTax, type BirthSummary } from '@/lib/simulation/lifeSummary';
import { AmountRow, LegendBox, LegendRow, ResultHeading, cardStyle } from './parts';

/** 0.1万円まで出す */
const precise = (value: number) =>
  `${value < 0 ? '−' : ''}${Math.abs(value).toLocaleString('ja-JP', { minimumFractionDigits: 1, maximumFractionDigits: 1 })}万円`;

/** 手取り。今の年収での税と社会保険、産休と育休の給付 */
export function LifeTax({ plan, years }: { plan: LifePlan; years: LifeYear[] }) {
  const tax = useMemo(() => currentTax(plan), [plan]);
  const birth = useMemo(() => birthSummary(plan, years), [plan, years]);
  const { salary } = plan;

  const shares = [
    { label: '手取り', value: tax.net, color: colors.taxNet },
    { label: '社会保険', value: tax.social, color: colors.taxSocial },
    { label: '所得税', value: tax.income, color: colors.taxIncome },
    { label: '住民税', value: tax.resident, color: colors.taxResident },
  ];
  const { health, care, childSupport, pension, employment } = tax.socialParts;
  const social: [string, number][] = [
    ['健康保険', health],
    ['介護保険（40歳から）', care],
    ['子ども・子育て支援金', childSupport],
    ['厚生年金', pension],
    ['雇用保険', employment],
  ];
  const steps: [string, number][] = [
    ['年収', salary],
    ['給与所得控除', -tax.salaryDeduction],
    ['社会保険料', -tax.social],
    ['基礎控除', -tax.basicDeduction],
    ['配偶者控除', -tax.spouseDeduction],
    ['扶養控除', -tax.dependentDeduction],
    ['生命保険料控除', -tax.insuranceDeduction],
    ['iDeCo', -plan.ideco * 12],
    ['そのほかの控除', -plan.otherDeduction],
  ];
  const rows = (items: [string, number][]) =>
    items
      .filter(([, value]) => Math.abs(value) >= 0.05)
      .map(([label, value]) => <AmountRow key={label} label={label} value={precise(value)} />);

  return (
    <>
      <View style={cardStyle}>
        <ResultHeading
          lead="1年の手取り（目安）"
          figure={`約${formatCount(tax.net)}`}
          unit="万円"
          sub={`月にならすと${(Math.round(tax.net / 1.2) / 10).toLocaleString('ja-JP')}万円。年収の${
            salary ? Math.round((tax.net / salary) * 100) : 0
          }%`}
        />
        <View aria-hidden style={styles.bar}>
          {shares.map(({ label, value, color }) =>
            value > 0 ? <View key={label} style={{ flexGrow: value, flexBasis: 0, backgroundColor: color }} /> : null,
          )}
        </View>
        <View style={{ gap: 7 }}>
          {shares.map(({ label, value, color }) => (
            <LegendRow key={label} mark={<LegendBox color={color} />} label={label} value={precise(value)} />
          ))}
        </View>
      </View>

      <View style={[cardStyle, styles.card, { paddingBottom: 6 }]}>
        <AppText variant="section" heading={2} style={{ marginBottom: spacing.xs }}>
          知っておくと役立つ数字
        </AppText>
        <Fact label="年収が50万円増えたら" note="手取りで増える額" value={`約${formatCount(tax.moreNet)}万円`} />
        <Fact
          label="ふるさと納税の上限"
          note="自己負担が2,000円で済む目安"
          value={`約${tax.furusato.toLocaleString('ja-JP')}万円`}
        />
        {plan.ideco > 0 ? (
          <Fact
            label="iDeCoで減る税金"
            note="所得税と住民税の合計"
            value={`年に約${tax.idecoSaving.toLocaleString('ja-JP', { maximumFractionDigits: 1 })}万円`}
          />
        ) : null}
      </View>

      {birth ? <Birth birth={birth} /> : null}

      <View style={[cardStyle, styles.card]}>
        <AppText variant="section" heading={2} style={{ marginBottom: 6 }}>
          社会保険の内訳
        </AppText>
        {rows(social)}
        <AppText variant="section" heading={2} style={{ marginTop: 14, marginBottom: 6 }}>
          所得税の計算
        </AppText>
        {rows(steps)}
        <View style={styles.total}>
          <AmountRow strong label="税金がかかる金額" value={precise(tax.taxable)} />
          <AmountRow strong label="一番高い部分の税率" value={`${Math.round(tax.rate * 100)}%`} />
        </View>
      </View>
    </>
  );
}

function Fact({ label, note, value }: { label: string; note: string; value: string }) {
  return (
    <View style={styles.fact}>
      <View style={{ flex: 1, minWidth: 0 }}>
        <AppText variant="body">{label}</AppText>
        <AppText variant="caption" color="body">
          {note}
        </AppText>
      </View>
      <AppText strong style={{ fontSize: 16, lineHeight: 24 }}>
        {value}
      </AppText>
    </View>
  );
}

const PERIODS = ['出産の前の年', '出産の年', '次の年', 'その次の年'];

function Birth({ birth: { year, people, household } }: { birth: BirthSummary }) {
  const top = Math.max(1, ...household.map((value) => value ?? 0));
  return (
    <View style={[cardStyle, styles.card]}>
      <AppText variant="section" heading={2}>
        産休と育休でもらえるお金
      </AppText>
      <AppText color="body">
        {year.age}歳（{year.year}年）の出産
      </AppText>
      {people.map(({ who, leaveMonths, maternity, childcare }) => (
        <View key={who} style={styles.person}>
          <View style={styles.personHead}>
            <AppText variant="label">{who === 'self' ? '自分' : '配偶者'}</AppText>
            <AppText variant="label">育休{leaveMonths}か月</AppText>
          </View>
          {maternity > 0 ? <AmountRow label="産休の手当" value={`約${formatCount(maternity)}万円`} /> : null}
          <AmountRow label="育休の給付" value={`約${formatCount(childcare)}万円`} />
        </View>
      ))}
      <AppText variant="label" heading={3} style={{ marginTop: 12, marginBottom: 4 }}>
        世帯の給料と給付（手取り）
      </AppText>
      {household.map((value, i) =>
        value === null ? null : (
          <View key={PERIODS[i]} style={styles.period}>
            <AppText color="body" style={{ width: 92 }}>
              {PERIODS[i]}
            </AppText>
            <View aria-hidden style={{ flex: 1 }}>
              <View style={[styles.periodBar, { width: `${Math.min(100, Math.max(0, (value / top) * 100))}%` }]} />
            </View>
            <AppText variant="label" style={{ minWidth: 68, textAlign: 'right' }}>
              {formatCount(value)}万円
            </AppText>
          </View>
        ),
      )}
      <AppText color="body" style={{ marginTop: spacing.xs, fontSize: 13, lineHeight: 20 }}>
        給付に税金はかからず、休んでいる間は社会保険料も免除として計算しています。住民税は前の年の収入で決まるため、実際には休みに入った年の負担が重くなります。
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { paddingTop: 14, paddingHorizontal: 16, paddingBottom: 14 },
  bar: { marginTop: 16, marginBottom: 12, height: 24, borderRadius: 4, overflow: 'hidden', flexDirection: 'row', gap: 2 },
  fact: {
    minHeight: 56,
    paddingVertical: 6,
    borderTopWidth: 1,
    borderTopColor: colors.line,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  total: { marginTop: 4, paddingTop: 6, borderTopWidth: 1, borderTopColor: colors.line },
  person: { marginTop: 10, paddingTop: 10, borderTopWidth: 1, borderTopColor: colors.line },
  personHead: { flexDirection: 'row', justifyContent: 'space-between' },
  period: { minHeight: 28, flexDirection: 'row', alignItems: 'center', gap: 10 },
  periodBar: { height: 12, borderRadius: 3, backgroundColor: colors.taxNet },
});
