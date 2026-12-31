import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { AppText, CategoryDot, Tap } from '@/components/ui';
import { colors, layout, spacing } from '@/constants/theme';
import type { EntryRow, EntryType } from '@/lib/api/types';
import { formatDay, formatSigned, formatWeekday } from '@/lib/format';
import { UNCATEGORIZED, netAmount, type CategoryLookup, type ParentTotal } from '@/lib/summary';

type DayListProps = { entries: EntryRow[]; resolve: CategoryLookup; onEdit: (entry: EntryRow) => void };

/** スマホの日付順の一覧。左に日付、右にその日の記録を並べる */
export function DayList({ entries, resolve, onEdit }: DayListProps) {
  const days = [...new Set(entries.map((e) => e.happened_on))].sort().reverse();
  return (
    <View style={styles.list}>
      {days.map((day) => {
        const rows = entries.filter((e) => e.happened_on === day);
        return (
          <Section
            key={day}
            width={64}
            title={String(Number(day.slice(8)))}
            weekday={formatWeekday(day)}
            titleLabel={formatDay(day)}
            total={rows.length > 1 ? netAmount(rows) : null}>
            {rows.map((entry, index) => {
              const { category, parent } = resolve(entry);
              return (
                <Row
                  key={entry.id}
                  index={index}
                  parentName={parent?.name}
                  name={category?.name ?? UNCATEGORIZED}
                  note={entry.note}
                  type={entry.type}
                  amount={entry.amount}
                  action="を編集"
                  onPress={() => onEdit(entry)}
                />
              );
            })}
          </Section>
        );
      })}
    </View>
  );
}

type CategoryListProps = { groups: ParentTotal[]; onOpenTrend: (categoryId: string) => void };

/** スマホのカテゴリ別合計。左に親カテゴリ、右に子カテゴリを並べる */
export function CategoryList({ groups, onOpenTrend }: CategoryListProps) {
  return (
    <View style={styles.list}>
      {groups.map((group) => (
        <Section
          key={`${group.type}${group.id}`}
          width={76}
          title={group.name}
          total={group.children.length > 1 ? (group.type === 'income' ? group.total : -group.total) : null}>
          {group.children.map(({ id, name, count, total }, index) => (
            <Row
              key={String(id)}
              index={index}
              parentName={group.name}
              name={name}
              note={`${count}件`}
              type={group.type}
              amount={total}
              action="の推移を見る"
              onPress={id ? () => onOpenTrend(id) : undefined}
            />
          ))}
        </Section>
      ))}
    </View>
  );
}

type SectionProps = {
  width: number;
  title: string;
  weekday?: string;
  /** 読み上げ用の見出し */
  titleLabel?: string;
  total: number | null;
  children: ReactNode;
};

function Section({ width, title, weekday, titleLabel, total, children }: SectionProps) {
  return (
    <View style={styles.section}>
      <View style={{ width, paddingTop: 11 }}>
        <AppText variant="item" heading={2} aria-label={titleLabel} style={{ fontSize: 16 }}>
          {title}
          {weekday ? (
            <AppText variant="caption" color="body">
              {` ${weekday}`}
            </AppText>
          ) : null}
        </AppText>
        {total === null ? null : (
          <AppText variant="caption" color="body" numberOfLines={1} style={styles.total}>
            {formatSigned(total).replace('¥', '')}
          </AppText>
        )}
      </View>
      <View style={styles.rows}>{children}</View>
    </View>
  );
}

type RowProps = {
  index: number;
  parentName?: string;
  name: string;
  note?: string | null;
  type: EntryType;
  amount: number;
  /** 読み上げで名前と金額に続ける、押したときの動き */
  action: string;
  onPress?: () => void;
};

function Row({ index, parentName, name, note, type, amount, action, onPress }: RowProps) {
  const signed = formatSigned(type === 'income' ? amount : -amount);
  const style = [styles.row, index > 0 && styles.divider];
  const content = (
    <>
      <CategoryDot name={parentName} />
      <AppText variant="body" numberOfLines={1} style={{ flexShrink: 1 }}>
        {name}
      </AppText>
      <AppText variant="caption" color="muted" numberOfLines={1} style={styles.note}>
        {note}
      </AppText>
      <AppText variant="item" color={type} style={styles.amount}>
        {signed}
      </AppText>
    </>
  );
  if (!onPress) return <View style={style}>{content}</View>;
  return (
    <Tap label={`${name} ${signed} ${action}`} onPress={onPress} style={style}>
      {content}
    </Tap>
  );
}

const styles = StyleSheet.create({
  list: { borderTopWidth: 1, borderTopColor: colors.ink },
  section: { flexDirection: 'row', borderBottomWidth: 1, borderBottomColor: colors.line },
  total: { marginTop: spacing.sm, letterSpacing: -0.24 },
  rows: { flex: 1, minWidth: 0 },
  row: { minHeight: layout.touchTarget, flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  divider: { borderTopWidth: 1, borderTopColor: colors.rowLine },
  note: { flex: 1, minWidth: 0 },
  amount: { fontSize: 16, flexShrink: 0 },
});
