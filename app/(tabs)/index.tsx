import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { Breakdown } from '@/components/home/Breakdown';
import { Calendar } from '@/components/home/Calendar';
import { BudgetCard } from '@/components/home/BudgetCard';
import { CompareCard } from '@/components/home/CompareCard';
import { RepeatEndCard } from '@/components/home/RepeatEndCard';
import { FutureLink, MoneyCard } from '@/components/home/Totals';
import {
  AppText,
  EmptyState,
  ErrorState,
  Icon,
  LoadingState,
  ModalSheet,
  MonthStepper,
  Notice,
  Screen,
  Tap,
} from '@/components/ui';
import { layout, spacing } from '@/constants/theme';
import { useIsWide } from '@/hooks/useIsCompact';
import { useFlash } from '@/hooks/useFlash';
import { useMonthEntries } from '@/hooks/useMonthEntries';
import { useToday } from '@/hooks/useToday';
import { useSignOut } from '@/hooks/useSignOut';
import { formatMonth, toMonthValue } from '@/lib/format';
import { categoryResolver, groupByParent, moneyTotals } from '@/lib/summary';

const TITLE = 'ダッシュボード';

export default function DashboardScreen() {
  const wide = useIsWide();
  const [month, setMonth] = useState(new Date());
  const flash = useFlash();
  const { entries, categories, isLoading, isError, retry } = useMonthEntries(month);

  const today = useToday();
  const resolve = categoryResolver(categories);
  const totals = moneyTotals(entries, resolve);
  const expenseGroups = groupByParent(entries, categories, 'expense');
  const incomeGroups = groupByParent(entries, categories, 'income');
  const monthKey = toMonthValue(month);
  const stepper = <MonthStepper value={month} onChange={setMonth} />;

  return (
    <Screen
      title={TITLE}
      hideTitle={wide}
      left={wide ? stepper : null}
      right={wide ? null : <HomeMenu />}
      fluid>
      {wide ? (
        <View>
          <AppText variant="title" heading={1}>
            {TITLE}
          </AppText>
          <AppText color="body">{formatMonth(month)}の予算、収入と支出</AppText>
        </View>
      ) : (
        stepper
      )}

      <Notice tone="success" message={flash} />
      {isLoading ? <LoadingState /> : null}
      {isError ? <ErrorState onRetry={retry} /> : null}
      {!isLoading && !isError ? (
        <View style={{ gap: wide ? 20 : spacing.sm }}>
          {monthKey === today.slice(0, 7) ? <RepeatEndCard resolve={resolve} /> : null}
          <View style={wide ? styles.cards : { gap: spacing.sm }}>
            <BudgetCard month={month} expenseGroups={expenseGroups} />
            <MoneyCard totals={totals} month={month} />
          </View>
          <CompareCard key={`compare${monthKey}`} month={month} entries={entries} />
          <FutureLink />
          {entries.length > 0 ? (
            <>
              <Calendar key={monthKey} month={month} entries={entries} categories={categories} />
              <Breakdown
                key={`breakdown${monthKey}`}
                month={month}
                spending={totals.spending}
                expenseGroups={expenseGroups}
                incomeGroups={incomeGroups}
              />
            </>
          ) : (
            <EmptyState title="この月の記録はまだありません" message="最初の記録を追加しましょう。" />
          )}
        </View>
      ) : null}
    </Screen>
  );
}

/** スマホの見出しのメニュー。PC版では左メニューの下にある */
function HomeMenu() {
  const [open, setOpen] = useState(false);
  const { error, onSignOut } = useSignOut();
  return (
    <>
      <Tap label="メニュー（使い方・ログアウト）" onPress={() => setOpen(true)} style={styles.menuButton}>
        <Icon name="menu" />
      </Tap>
      <ModalSheet visible={open} title="メニュー" onClose={() => setOpen(false)}>
        <View>
          <Tap
            label="使い方"
            onPress={() => {
              setOpen(false);
              router.navigate('/(tabs)/help');
            }}
            style={styles.menuItem}>
            <Icon name="help" />
            <AppText variant="body">使い方</AppText>
          </Tap>
          <Tap label="ログアウト" onPress={onSignOut} style={styles.menuItem}>
            <Icon name="logout" />
            <AppText variant="body">ログアウト</AppText>
          </Tap>
        </View>
        <Notice message={error} />
      </ModalSheet>
    </>
  );
}

const styles = StyleSheet.create({
  cards: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  menuButton: {
    width: layout.touchTarget,
    height: layout.touchTarget,
    marginRight: -10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  menuItem: { minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
});
