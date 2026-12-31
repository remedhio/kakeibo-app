import { Pressable, StyleSheet, View } from 'react-native';
import { AppText, CategoryDot, Tap } from '@/components/ui';
import { colors, layout } from '@/constants/theme';
import type { EntryRow } from '@/lib/api/types';
import { formatDay, formatMonthDay, formatSigned } from '@/lib/format';
import { UNCATEGORIZED, type CategoryLookup } from '@/lib/summary';

type Props = {
  entries: EntryRow[];
  resolve: CategoryLookup;
  /** 編集欄に出している記録。編集欄を並べない幅では渡さない */
  selectedId?: string | null;
  onSelect: (entry: EntryRow) => void;
};

// 日付・分類・金額は切れると読めないので幅を決め、残りをカテゴリとメモで分ける
const DATE = { width: 126 };
const CATEGORY = { flex: 24 };
const PARENT = { width: 80 };
const NOTE = { flex: 22 };
const AMOUNT = { width: 120 };
const COLUMNS = [
  { title: '日付', size: DATE },
  { title: 'カテゴリ', size: CATEGORY },
  { title: '分類', size: PARENT },
  { title: 'メモ', size: NOTE },
  { title: '金額', size: AMOUNT },
];

/** PC版の記録の表。行のどこを押しても開き、キーボードではカテゴリ名のボタンから開く */
export function EntryTable({ entries, resolve, selectedId, onSelect }: Props) {
  return (
    <View role="table" aria-label="記録">
      <View role="row" style={styles.head}>
        {COLUMNS.map(({ title, size }) => (
          <View key={title} role="columnheader" style={[styles.cell, size]}>
            <AppText variant="caption" color="body" style={[styles.headText, title === '金額' && styles.right]}>
              {title}
            </AppText>
          </View>
        ))}
      </View>
      {entries.map((entry, index) => {
        const { category, parent } = resolve(entry);
        const name = category?.name ?? UNCATEGORIZED;
        const newDay = entry.happened_on !== entries[index - 1]?.happened_on;
        const selected = entry.id === selectedId;
        return (
          <Pressable
            key={entry.id}
            role="row"
            tabIndex={-1}
            onPress={() => onSelect(entry)}
            style={[styles.row, index > 0 && (newDay ? styles.newDay : styles.sameDay), selected && styles.selected]}>
            <View role="cell" style={[styles.cell, DATE]}>
              <AppText color={newDay ? 'ink' : 'muted'} numberOfLines={1}>
                {formatDay(entry.happened_on)}
              </AppText>
            </View>
            <View role="rowheader" style={[styles.cell, CATEGORY]}>
              <Tap
                label={`${formatMonthDay(entry.happened_on)} ${name} を編集`}
                selected={selectedId === undefined ? undefined : selected}
                onPress={() => onSelect(entry)}
                style={styles.name}>
                <AppText variant="body" numberOfLines={2} style={{ fontWeight: '500', lineHeight: 20 }}>
                  {name}
                </AppText>
              </Tap>
            </View>
            <View role="cell" style={[styles.cell, styles.parent, PARENT]}>
              <CategoryDot name={parent?.name} />
              <AppText color="body" numberOfLines={1} style={{ flexShrink: 1 }}>
                {parent?.name ?? UNCATEGORIZED}
              </AppText>
            </View>
            <View role="cell" style={[styles.cell, NOTE]}>
              <AppText color="body">{entry.note}</AppText>
            </View>
            <View role="cell" style={[styles.cell, AMOUNT]}>
              <AppText variant="item" color={entry.type} style={styles.right}>
                {formatSigned(entry.type === 'income' ? entry.amount : -entry.amount)}
              </AppText>
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  head: { height: 36, flexDirection: 'row', alignItems: 'center', borderBottomWidth: 1, borderBottomColor: colors.ink },
  headText: { fontWeight: '500' },
  right: { textAlign: 'right' },
  row: { minHeight: 40, flexDirection: 'row', alignItems: 'center' },
  newDay: { borderTopWidth: 1, borderTopColor: colors.controlLine },
  sameDay: { borderTopWidth: 1, borderTopColor: colors.rowLine },
  selected: { backgroundColor: colors.selected },
  cell: { paddingHorizontal: 10, minWidth: 0 },
  parent: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  name: { minHeight: layout.smallControl, justifyContent: 'center', alignSelf: 'flex-start', maxWidth: '100%' },
});
