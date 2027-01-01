import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { AppText, Button, Icon, Notice, Tap } from '@/components/ui';
import { colors, layout, radius, spacing } from '@/constants/theme';
import { useEndingRepeats } from '@/hooks/useEndingRepeats';
import { useToday } from '@/hooks/useToday';
import type { EntryRow } from '@/lib/api/types';
import { failureMessage } from '@/lib/errors';
import { formatCurrency } from '@/lib/format';
import { UNCATEGORIZED, type CategoryLookup } from '@/lib/summary';

/** 毎月の記録が今月か先月で終わることを知らせ、続けるか終えるかを選んでもらう */
export function RepeatEndCard({ resolve }: { resolve: CategoryLookup }) {
  const thisMonth = useToday().slice(0, 7);
  const { ending, finish, undo } = useEndingRepeats();
  const [finished, setFinished] = useState<EntryRow | null>(null);
  const nameOf = (entry: EntryRow) => resolve(entry).category?.name ?? UNCATEGORIZED;

  const pending = finish.isPending || undo.isPending;
  const failure = finish.isError
    ? failureMessage('変更できませんでした', finish.error)
    : undo.isError
      ? failureMessage('元に戻せませんでした', undo.error)
      : null;
  const onFinish = (last: EntryRow) => {
    undo.reset();
    finish.mutate(last, { onSuccess: () => setFinished(last) });
  };

  return (
    <>
      {ending.length > 0 ? (
        <View style={styles.card}>
          <View style={styles.header}>
            <Icon name="calendar" size={15} color={colors.expenseIcon} />
            <AppText variant="item" heading={2} style={{ flex: 1, minWidth: 0 }}>
              {titleOf(ending, thisMonth)}
            </AppText>
          </View>
          <AppText color="body" style={styles.lead}>
            続くものは、続きを登録してください。
          </AppText>
          {ending.map((last) => {
            const name = nameOf(last);
            const note = last.note?.trim();
            return (
              <View key={last.id} style={styles.row}>
                <View style={{ flex: 1, minWidth: 0 }}>
                  <AppText variant="body" numberOfLines={1}>
                    {name}
                    {note ? (
                      <AppText variant="caption" color="body">
                        {`  ${note}`}
                      </AppText>
                    ) : null}
                  </AppText>
                  <AppText variant="caption" color="body" numberOfLines={1}>
                    {formatCurrency(last.amount)}、{monthName(last)}まで
                  </AppText>
                </View>
                <Tap
                  label={`${name}を終える`}
                  disabled={pending}
                  onPress={() => onFinish(last)}
                  style={[styles.finish, pending && { opacity: 0.5 }]}>
                  <AppText variant="label" color="body">
                    終える
                  </AppText>
                </Tap>
                <Tap
                  label={`${name}を続ける`}
                  onPress={() => router.navigate({ pathname: '/(tabs)/extend', params: { repeat: last.repeat_id! } })}
                  style={styles.extend}>
                  <AppText variant="label">続ける</AppText>
                </Tap>
              </View>
            );
          })}
        </View>
      ) : null}
      <Notice message={failure} />
      {finished ? (
        <View role="status" style={styles.finished}>
          <AppText style={{ flex: 1, minWidth: 0 }}>{nameOf(finished)}のお知らせを消しました</AppText>
          <Button
            title="元に戻す"
            variant="ghost"
            disabled={pending}
            onPress={() => undo.mutate(finished, { onSuccess: () => setFinished(null) })}
          />
        </View>
      ) : null}
    </>
  );
}

const monthName = (entry: EntryRow) => `${Number(entry.happened_on.slice(5, 7))}月`;

function titleOf(ending: EntryRow[], thisMonth: string): string {
  const months = new Set(ending.map((e) => e.happened_on.slice(0, 7)));
  if (months.size > 1) return '終わりになる毎月の記録があります';
  const [month] = months;
  const name = monthName(ending[0]);
  return month === thisMonth ? `毎月の記録が${name}で終わります` : `毎月の記録が${name}で終わりました`;
}

const styles = StyleSheet.create({
  card: {
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.card,
    paddingTop: 14,
    paddingHorizontal: 20,
    paddingBottom: spacing.xs,
  },
  header: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  lead: { marginTop: 4, marginBottom: 6, fontSize: 13 },
  row: {
    minHeight: 56,
    borderTopWidth: 1,
    borderTopColor: colors.rowLine,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  finish: { minHeight: layout.touchTarget, paddingHorizontal: 10, justifyContent: 'center' },
  extend: {
    minHeight: layout.touchTarget,
    paddingHorizontal: spacing.base,
    borderWidth: 1,
    borderColor: colors.controlLine,
    borderRadius: radius.control,
    justifyContent: 'center',
  },
  finished: {
    paddingLeft: spacing.base,
    borderRadius: radius.group,
    backgroundColor: colors.group,
    flexDirection: 'row',
    alignItems: 'center',
  },
});
