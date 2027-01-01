import { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import { AppText } from '@/components/ui';
import { colors, spacing } from '@/constants/theme';
import { formatCount } from '@/lib/simulation/display';
import type { LifePlan, LifeYear, LoanType } from '@/lib/simulation/lifePlan';
import { compareLoanTypes, loanSummary } from '@/lib/simulation/loanSummary';
import { AmountRow, cardStyle } from './parts';

export const LOAN_TYPE_LABELS: Record<LoanType, string> = {
  single: '単身ローン',
  pair: 'ペアローン',
  jointDebt: '連帯債務',
  jointGuarantee: '連帯保証',
};

const man = (value: number) => `約${formatCount(value)}万円`;
const monthly = (value: number) => `月${value.toLocaleString('ja-JP', { maximumFractionDigits: 1 })}万円`;
const left = (value: number) => (value >= 0.5 ? `${formatCount(value)}万円分が残る` : '残らない');

/** これから買う家の住宅ローン。返済と控除、借り方による違い */
export function LifeLoan({ plan, years }: { plan: LifePlan; years: LifeYear[] }) {
  const summary = useMemo(() => loanSummary(plan, years), [plan, years]);
  const coupled = plan.partner !== 'none';
  const choices = useMemo(() => (summary && coupled ? compareLoanTypes(plan) : []), [plan, summary, coupled]);
  if (!summary) return null;

  const { loans, credit } = summary;
  return (
    <View style={[cardStyle, styles.card]}>
      <AppText variant="section" heading={2}>
        住宅ローン{coupled ? `（${LOAN_TYPE_LABELS[plan.loanType]}）` : ''}
      </AppText>
      <AppText color="body" style={styles.note}>
        {plan.buyAge}歳で買うとき。金額は、そのときの金額です。
      </AppText>
      {loans.map((loan) => (
        <View key={loan.payer} style={styles.block}>
          {loans.length > 1 ? (
            <AppText variant="label" heading={3}>
              {loan.payer === 'self' ? '自分のローン' : '配偶者のローン'}
            </AppText>
          ) : null}
          <AmountRow label="借りる額" value={`${formatCount(loan.amount)}万円`} />
          <AmountRow strong label="毎月の返済" value={monthly(loan.monthlyPayment)} />
          <AmountRow
            label={loan.payer === 'both' ? '2人の年収に対する割合' : '年収に対する割合'}
            value={loan.incomeShare === null ? '年収なし' : `${Math.round(loan.incomeShare * 100)}%`}
          />
          <AmountRow label="利息の合計" value={man(loan.interest)} />
        </View>
      ))}
      <View style={styles.block}>
        <AmountRow strong label="ローン控除の合計" value={man(credit.self + credit.partner)} />
        {credit.partner >= 0.5 ? (
          <>
            <AmountRow label="自分" value={man(credit.self)} />
            <AmountRow label="配偶者" value={man(credit.partner)} />
          </>
        ) : null}
      </View>

      {choices.length ? (
        <>
          <AppText variant="section" heading={2} style={{ marginTop: 14 }}>
            借り方を変えると
          </AppText>
          <AppText color="body" style={styles.note}>
            家の値段と頭金は同じで、控除の合計と、亡くなったときのローンを比べます。
          </AppText>
          {choices.map((choice) => {
            const chosen = choice.type === plan.loanType;
            return (
              <View key={choice.type} style={styles.block}>
                <AmountRow
                  strong
                  label={`${LOAN_TYPE_LABELS[choice.type]}${chosen ? '（今の条件）' : ''}`}
                  value={`控除 ${man(choice.credit)}`}
                />
                <AmountRow label="自分が亡くなると" value={left(choice.left.self)} />
                <AmountRow label="配偶者が亡くなると" value={left(choice.left.partner)} />
              </View>
            );
          })}
        </>
      ) : null}
      <AppText color="body" style={[styles.note, { marginTop: spacing.xs }]}>
        控除は、払う税金より多くは戻りません。
        {coupled
          ? '家の持分は、お金を出した割合と同じとしています。割合が違うと、贈与税がかかることがあります。ペアローンは契約が2つになり、印紙代などが増えますが、計算には入れていません。'
          : ''}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { paddingTop: 14, paddingHorizontal: 16, paddingBottom: 14 },
  note: { fontSize: 13, lineHeight: 20 },
  block: { marginTop: 8, paddingTop: 8, borderTopWidth: 1, borderTopColor: colors.line },
});
