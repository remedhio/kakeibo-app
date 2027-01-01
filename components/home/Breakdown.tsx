import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { AppText, CategoryTile, Group, GroupBody, Icon, Tap, rowDivider } from '@/components/ui';
import { colors, layout, radius, spacing } from '@/constants/theme';
import { useIsWide } from '@/hooks/useIsCompact';
import { formatCurrency, formatSigned, toMonthValue } from '@/lib/format';
import { groupKind, type ChildTotal, type MoneyKind, type ParentTotal } from '@/lib/summary';
import { trendParams } from '@/lib/trend';
import { ShareBar } from './Totals';

type Props = {
  month: Date;
  /** 投資を除く支出の合計 */
  spending: number;
  expenseGroups: ParentTotal[];
  incomeGroups: ParentTotal[];
};

const KINDS: { value: MoneyKind; label: string }[] = [
  { value: 'spending', label: '支出' },
  { value: 'investment', label: '投資' },
  { value: 'income', label: '収入' },
];

export function Breakdown({ month, spending, expenseGroups, incomeGroups }: Props) {
  const wide = useIsWide();
  const [type, setType] = useState<MoneyKind>('spending');
  const groupsOf = (kind: MoneyKind) => [...expenseGroups, ...incomeGroups].filter((g) => groupKind(g) === kind);
  const openEntries = () =>
    router.navigate({ pathname: '/(tabs)/entries', params: { month: toMonthValue(month) } });
  const openTrend = (id: string) => router.navigate({ pathname: '/(tabs)/trend', params: trendParams(id, month) });
  const percent = (group: ParentTotal) => {
    const kind = groupKind(group);
    if (kind === 'investment') return '支出に含みません';
    return kind === 'spending' ? `${Math.round((group.total / spending) * 100)}%` : null;
  };

  if (wide) {
    const groups = groupsOf(type);
    return (
      <>
        <View style={styles.wideHeader}>
          <AppText variant="section" heading={2} style={{ marginRight: 12 }}>
            カテゴリ別内訳
          </AppText>
          {KINDS.map(({ value, label }) => (
            <Tap
              key={value}
              label={`${label}の内訳`}
              selected={type === value}
              onPress={() => setType(value)}
              style={[styles.typeTab, type === value && { backgroundColor: colors.tabActive }]}>
              <AppText variant="label">{label}</AppText>
            </Tap>
          ))}
          <View style={{ flex: 1 }} />
          <Tap label="記録を見る" onPress={openEntries} style={styles.wideLink}>
            <Icon name="list" size={16} />
            <AppText variant="label">記録を見る</AppText>
          </Tap>
        </View>
        <View style={styles.columns}>
          {groups.map((group) => (
            <View key={String(group.id)} style={styles.column}>
              <Group header={<GroupHeader group={group} percent={percent(group)} />}>
                {group.children.map((child) => (
                  <ChildCard key={String(child.id)} child={child} income={type === 'income'} onPress={openTrend} />
                ))}
              </Group>
            </View>
          ))}
          {groups.length === 0 ? (
            <AppText color="body">この月の{KINDS.find((k) => k.value === type)!.label}はありません</AppText>
          ) : null}
        </View>
      </>
    );
  }

  return (
    <View style={{ gap: spacing.sm, paddingTop: spacing.sm }}>
      <View style={styles.header}>
        <AppText variant="section" heading={2}>
          カテゴリ別内訳
        </AppText>
        <Tap label="記録を見る" onPress={openEntries} style={styles.link}>
          <AppText variant="label">記録を見る</AppText>
          <Icon name="chevronRight" size={14} />
        </Tap>
      </View>
      <ShareBar groups={groupsOf('spending')} total={spending} />
      {KINDS.flatMap(({ value }) => groupsOf(value)).map((group) => (
        <CollapsibleGroup
          key={`${group.type}${group.id}`}
          group={group}
          percent={percent(group)}
          onOpenTrend={openTrend}
        />
      ))}
    </View>
  );
}

function GroupHeader({ group, percent }: { group: ParentTotal; percent: string | null }) {
  return (
    <View style={styles.groupHeader}>
      <CategoryTile name={group.name} />
      <AppText variant="label" strong heading={3} style={{ flexShrink: 0 }}>
        {group.name}
      </AppText>
      {percent ? (
        <AppText variant="caption" color="muted">
          {percent}
        </AppText>
      ) : null}
      <AppText variant="label" strong style={{ marginLeft: 'auto', flexShrink: 0 }}>
        {formatCurrency(group.total)}
      </AppText>
    </View>
  );
}

type CollapsibleProps = { group: ParentTotal; percent: string | null; onOpenTrend: (id: string) => void };

/** スマホでは縦に長くなりすぎないよう、親カテゴリの合計だけを出し、押すと子カテゴリを開く */
function CollapsibleGroup({ group, percent, onOpenTrend }: CollapsibleProps) {
  const [open, setOpen] = useState(false);
  const sign = group.type === 'income' ? 1 : -1;
  // 未分類には子カテゴリがないので、開くものがない
  if (group.id === null) {
    return (
      <Group
        header={
          <View style={styles.fixedHeader}>
            <GroupHeader group={group} percent={percent} />
          </View>
        }
      />
    );
  }
  return (
    <Group
      header={
        <Tap
          label={`${group.name} ${percent ?? ''} ${formatCurrency(group.total)}`}
          expanded={open}
          onPress={() => setOpen(!open)}
          style={styles.toggle}>
          <GroupHeader group={group} percent={percent} />
          <Icon name={open ? 'chevronDown' : 'chevronRight'} size={14} color={colors.muted} />
        </Tap>
      }>
      {open ? (
        <GroupBody>
          {group.children.map((child, index) => {
            const amount = formatSigned(sign * child.total);
            return (
              <Tap
                key={child.id}
                label={`${child.name} ${amount} の推移を見る`}
                onPress={() => child.id && onOpenTrend(child.id)}
                style={[styles.child, rowDivider(index)]}>
                <AppText variant="body" color="body" numberOfLines={1} style={{ flex: 1, minWidth: 0 }}>
                  {child.name}
                </AppText>
                <AppText variant="item" color={group.type} style={{ flexShrink: 0 }}>
                  {amount}
                </AppText>
              </Tap>
            );
          })}
        </GroupBody>
      ) : null}
    </Group>
  );
}

type ChildCardProps = { child: ChildTotal; income: boolean; onPress: (id: string) => void };

function ChildCard({ child, income, onPress }: ChildCardProps) {
  const { id } = child;
  const amount = income ? formatSigned(child.total) : formatCurrency(child.total);
  const [, m, d] = child.lastDate.split('-').map(Number);
  const content = (
    <>
      <AppText variant="body" color="body" numberOfLines={1} style={{ lineHeight: 18 }}>
        {child.name}
      </AppText>
      <AppText strong numberOfLines={1} style={styles.childAmount}>
        {amount}
      </AppText>
      <View style={styles.childFooter}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
          <Icon name="calendar" size={12} />
          <AppText variant="caption">{`${m}月${d}日`}</AppText>
        </View>
        <AppText variant="caption" color="muted">
          {child.count}件
        </AppText>
      </View>
    </>
  );
  if (!id) return <View style={styles.childCard}>{content}</View>;
  return (
    <Tap label={`${child.name} ${amount} の推移を見る`} onPress={() => onPress(id)} style={styles.childCard}>
      {content}
    </Tap>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  link: { minHeight: layout.touchTarget, flexDirection: 'row', alignItems: 'center', gap: 4 },
  toggle: { flex: 1, minHeight: layout.touchTarget, flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  fixedHeader: {
    flex: 1,
    minHeight: layout.touchTarget,
    flexDirection: 'row',
    alignItems: 'center',
    paddingRight: 22,
  },
  // 狭い列で金額が大きいときは、金額を次の行に送る
  groupHeader: {
    flexGrow: 1,
    flexShrink: 1,
    minWidth: 0,
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    columnGap: 6,
  },
  child: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, minHeight: layout.touchTarget },
  wideHeader: {
    minHeight: 60,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: colors.line,
  },
  typeTab: { height: 38, paddingHorizontal: 12, borderRadius: radius.segment, justifyContent: 'center' },
  wideLink: {
    height: 38,
    paddingHorizontal: 12,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.control,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  columns: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-start', gap: 6 },
  column: { flexGrow: 1, flexShrink: 1, flexBasis: 192, minWidth: 0, maxWidth: 320 },
  childCard: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.inner,
    padding: spacing.sm,
  },
  childAmount: { marginTop: 4, fontSize: 20, lineHeight: 24, letterSpacing: -0.2 },
  childFooter: {
    marginTop: 12,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: colors.line,
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
});
