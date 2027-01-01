import { memo, useDeferredValue, useMemo, useState } from 'react';
import { View } from 'react-native';
import { AppText } from '@/components/ui';
import { spacing } from '@/constants/theme';
import { useIsWide } from '@/hooks/useIsCompact';
import { blankItems, requiredItems, toLifePlan } from '@/lib/simulation/lifeData';
import { simulateLifePlan, type LifePlan } from '@/lib/simulation/lifePlan';
import { Segments } from './controls';
import { LifeForm, type GroupId } from './LifeForm';
import { LifeOutlook } from './LifeOutlook';
import { LifeRisk } from './LifeRisk';
import { LifeTable } from './LifeTable';
import { LifeTax } from './LifeTax';
import { Columns, cardStyle } from './parts';
import type { SimulationProps } from './SimulationScreen';

type ViewName = 'outlook' | 'tax' | 'risk' | 'table';
const VIEWS: { value: ViewName; label: string }[] = [
  { value: 'outlook', label: '見通し' },
  { value: 'tax', label: '手取り' },
  { value: 'risk', label: 'もしも' },
  { value: 'table', label: '年の表' },
];

/** 結果に関わる条件だけを出す。なければ全部 */
const SHOWN_GROUPS: Partial<Record<ViewName, GroupId[]>> = {
  tax: ['family', 'birth', 'work', 'deduction', 'insurance'],
  risk: ['insurance', 'family', 'living', 'home'],
};

/** ライフプラン。1年ごとの手取り、支出、資産 */
export function Life({ plan, edit, averages, conditions }: SimulationProps) {
  const wide = useIsWide();
  const [view, setView] = useState<ViewName>('outlook');
  const { life, shared } = plan;

  const monthlyInvestment = shared.monthlyInvestment ?? averages.investment;
  const lifePlan = useMemo(() => toLifePlan(life, shared, monthlyInvestment), [life, shared, monthlyInvestment]);
  // 結果の計算は重いので、入力を先に画面に出してから追いつかせる
  const deferred = useDeferredValue(lifePlan);
  const missing = requiredItems(life);
  const blanks = blankItems(life, shared);
  const pension = useMemo(
    () => deferred && (simulateLifePlan(deferred).find((y) => y.grossPension > 0)?.grossPension ?? 0),
    [deferred],
  );

  const results = (
    <>
      <Segments label="見るもの" options={VIEWS} value={view} onChange={setView} />
      {missing.length || !deferred ? (
        <View style={cardStyle}>
          <AppText variant="title" heading={2} style={{ fontSize: 20, lineHeight: 28 }}>
            {missing.join('と') || '条件'}を入れてください
          </AppText>
          <AppText variant="body" color="body" style={{ marginTop: spacing.xs }}>
            入れると、{life.endAge}歳までの資産の目安と、今の手取りが出ます。ほかの項目は、後からでも足せます。
          </AppText>
        </View>
      ) : (
        <>
          <Results view={view} plan={deferred} />
          {blanks.length ? (
            <AppText color="body" style={{ fontSize: 13, lineHeight: 20 }}>
              未入力なので0円として計算している項目: {blanks.join('、')}
            </AppText>
          ) : null}
        </>
      )}
    </>
  );

  return (
    <Columns
      results={results}
      conditions={
        <>
          {/* スマホの「年の表」では、表だけを出す */}
          {wide || view !== 'table' || missing.length
            ? conditions(
                '条件',
                <LifeForm
                  plan={plan}
                  edit={edit}
                  averages={averages}
                  show={missing.length ? undefined : SHOWN_GROUPS[view]}
                  pension={pension ?? undefined}
                />,
                '変えたい項目だけ開いてください。',
              )
            : null}
          <AppText color="body" style={{ fontSize: 13, lineHeight: 20 }}>
            2027年1月に公表されている制度をもとにした目安です。会社員で、協会けんぽの全国平均の保険料率として計算しています。公務員、自営業、健康保険組合の人は金額が変わります。税率、保険料率、年金のしくみは今後も変わります。投資は元本を下回ることがあります。この結果は目安で、特定の商品や買い方をすすめるものではありません。
          </AppText>
        </>
      }
    />
  );
}

export type Money = 'present' | 'nominal';
export type MoneyProps = { money: Money; onMoney: (money: Money) => void };

const Results = memo(function Results({ view, plan }: { view: ViewName; plan: LifePlan }) {
  const [money, setMoney] = useState<Money>('present');
  const years = useMemo(() => simulateLifePlan(plan), [plan]);
  const props = { plan, years, money, onMoney: setMoney };
  if (view === 'tax') return <LifeTax plan={plan} years={years} />;
  if (view === 'risk') return <LifeRisk {...props} />;
  if (view === 'table') return <LifeTable {...props} />;
  return <LifeOutlook {...props} />;
});
