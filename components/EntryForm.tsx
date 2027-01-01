import { useEffect, useMemo, useRef, useState, type ReactNode, type RefObject } from 'react';
import { ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { router } from 'expo-router';
import { RepeatInfo } from '@/components/RepeatInfo';
import {
  AppText,
  Button,
  CategoryDot,
  Chip,
  DateField,
  Icon,
  MonthField,
  Notice,
  ParentTabs,
  Screen,
  Tap,
  TextField,
  TypeToggle,
} from '@/components/ui';
import { colors, layout, numeric, radius, spacing, typography } from '@/constants/theme';
import type { EntryType } from '@/lib/api/types';
import { useToday } from '@/hooks/useToday';
import { collapseCategoriesForDisplay } from '@/lib/categories';
import { parseAmountInput, validateEntryForm } from '@/lib/entryForm';
import { addMonths, formatCurrency, formatDay, formatMonth, generateMonthlyDates, sortParentCategories, toISODate } from '@/lib/format';
import type { QuickPick } from '@/lib/quickPicks';
import { byOrder } from '@/lib/summary';

export type FormCategory = {
  id: string;
  name: string;
  type: EntryType;
  parent_id: string | null;
  order: number | null;
};

export type EntryFormValues = {
  type: EntryType;
  amount: string;
  note: string;
  categoryId: string | null;
  selectedParentId: string | null;
  selectedDate: Date;
  isFixedExpense: boolean;
  startDate: Date;
  endDate: Date;
};

type Props = {
  title: string;
  categories: FormCategory[];
  /** 最初の値。あとから変えても反映しない（入力中の内容を消さないため） */
  initial?: Partial<EntryFormValues>;
  submitLabel: string;
  loading?: boolean;
  /** 保存・更新に失敗した理由。入力ミスはこのフォームが自分で出す */
  submitError?: string | null;
  successMessage?: string | null;
  /** 完了のお知らせの横に「取り消す」を出す */
  onUndo?: () => void;
  undoLabel?: string;
  undoing?: boolean;
  /** 今の入力内容。画面側が、あとから読むために渡す */
  valuesRef?: RefObject<EntryFormValues | null>;
  /** この日付で続けて保存した件数と合計。今日以外の日付のときに出す */
  series?: { count: number; total: number };
  /** 別の日付に変えたとき */
  onDateChange?: () => void;
  /** 何も入力していない間は、日付が変わったら「今日」も次の日に進める */
  followToday?: boolean;
  /** 1回押すとカテゴリとメモが入る、よく使う組み合わせ。支出のときだけ出す */
  quickPicks?: QuickPick[];
  /** 固定費を「毎月くり返す」で登録できるようにする */
  allowRepeat?: boolean;
  onSubmit: (values: EntryFormValues) => void;
  onClose?: () => void;
  onDelete?: () => void;
  onOpenTrend?: (categoryId: string, values: EntryFormValues) => void;
  /** くり返しで作った記録の、期間と件数 */
  repeatRange?: string | null;
  /** フォームの上に出すお知らせ */
  children?: ReactNode;
};

const REPEAT_MONTHS = 12;
const REPEATABLE_PARENT = '固定費';
/** はじめに開いておく親カテゴリ */
const DEFAULT_PARENT: Record<EntryType, string> = { expense: '変動費', income: '給料' };

const formatAmountInput = (amount: string) => (/^\d+$/.test(amount) ? Number(amount).toLocaleString('ja-JP') : amount);

export function EntryForm({
  title,
  categories,
  initial,
  submitLabel,
  loading,
  submitError,
  successMessage,
  onUndo,
  undoLabel = '取り消す',
  undoing,
  valuesRef,
  series,
  onDateChange,
  followToday,
  quickPicks = [],
  allowRepeat,
  onSubmit,
  onClose,
  onDelete,
  onOpenTrend,
  repeatRange,
  children,
}: Props) {
  const [type, setType] = useState<EntryType>(initial?.type ?? 'expense');
  const [amount, setAmount] = useState(initial?.amount ?? '');
  const [note, setNote] = useState(initial?.note ?? '');
  // 支出と収入を行き来しても、それぞれで選んだカテゴリを残す
  const [categoryIds, setCategoryIds] = useState<Partial<Record<EntryType, string | null>>>({
    [initial?.type ?? 'expense']: initial?.categoryId,
  });
  const [parentIds, setParentIds] = useState<Partial<Record<EntryType, string | null>>>({
    [initial?.type ?? 'expense']: initial?.selectedParentId,
  });
  const [selectedDate, setSelectedDate] = useState(initial?.selectedDate ?? new Date());
  const [repeat, setRepeat] = useState(initial?.isFixedExpense ?? false);
  const [startDate, setStartDate] = useState(() => initial?.startDate ?? addMonths(new Date(), 0));
  const [endDate, setEndDate] = useState(() => initial?.endDate ?? addMonths(new Date(), REPEAT_MONTHS - 1));
  const [attempted, setAttempted] = useState(false);

  const { categories: displayCategories, idMap } = useMemo(
    () => collapseCategoriesForDisplay(categories),
    [categories]
  );
  const parents = useMemo(
    () => sortParentCategories(displayCategories.filter((c) => c.type === type && c.parent_id === null), type),
    [displayCategories, type]
  );

  const resolve = (id?: string | null) => displayCategories.find((c) => id && c.id === (idMap.get(id) ?? id));
  const category = resolve(categoryIds[type]);
  const owner = category && resolve(category.parent_id ?? category.id);
  const openParent =
    resolve(parentIds[type]) ?? owner ?? parents.find((p) => p.name === DEFAULT_PARENT[type]) ?? parents[0];
  const childCategories = displayCategories.filter((c) => openParent && c.parent_id === openParent.id).sort(byOrder);

  const canRepeat = !!allowRepeat && owner?.name === REPEATABLE_PARENT;
  const isFixedExpense = canRepeat && repeat;
  const repeatCount = generateMonthlyDates(startDate, endDate).length;

  const startRepeat = () => {
    if (isFixedExpense) return;
    setStartDate(addMonths(selectedDate, 0));
    setEndDate(addMonths(selectedDate, REPEAT_MONTHS - 1));
    setRepeat(true);
  };

  const amountRef = useRef<TextInput>(null);
  const pickQuick = (pick: QuickPick) => {
    setCategoryIds({ ...categoryIds, [type]: pick.categoryId });
    setParentIds({ ...parentIds, [type]: null });
    setRepeat(false);
    // 自分で書いたメモは消さない
    if (!note.trim() || quickPicks.some((q) => q.note === note)) setNote(pick.note);
    if (!amount) amountRef.current?.focus();
  };

  const values: EntryFormValues = {
    type,
    amount,
    note,
    categoryId: category?.id ?? null,
    selectedParentId: openParent?.id ?? null,
    selectedDate,
    isFixedExpense,
    startDate,
    endDate,
  };
  useEffect(() => {
    if (valuesRef) valuesRef.current = values;
  });
  const inputError = validateEntryForm(values);
  const shownError = attempted ? inputError : null;
  const errorMessage = shownError?.message ?? submitError;

  const handleSubmit = () => {
    setAttempted(true);
    if (!inputError) onSubmit(values);
  };

  const todayISO = useToday();
  const today = new Date(`${todayISO}T00:00:00`);
  const yesterday = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 1);
  const isDay = (day: Date) => toISODate(day) === toISODate(selectedDate);
  const changeDate = (next: Date) => {
    if (!isDay(next)) onDateChange?.();
    setSelectedDate(next);
  };
  const shownToday = useRef(todayISO);
  useEffect(() => {
    const before = shownToday.current;
    shownToday.current = todayISO;
    const empty = !amount && !note.trim() && !category;
    if (followToday && before !== todayISO && empty && toISODate(selectedDate) === before) changeDate(today);
    // 日付が変わったときだけ確かめる
  }, [todayISO]);

  return (
    <Screen
      title={title}
      hideAdd
      right={
        <>
          <TypeToggle value={type} onChange={setType} />
          {onClose ? (
            <Tap label="閉じる" onPress={onClose} style={styles.close}>
              <Icon name="close" />
            </Tap>
          ) : null}
        </>
      }
      footer={
        <>
          <Notice message={errorMessage} style={{ textAlign: 'center' }} />
          {/* 入力ミスを出している間も、取り消しはできるようにする */}
          {successMessage && (onUndo || !errorMessage) ? (
            <View style={styles.saved}>
              <Notice tone="success" message={successMessage} style={{ flexShrink: 1 }} />
              {onUndo ? (
                <Tap label={undoLabel} onPress={onUndo} disabled={undoing || loading} style={styles.undo}>
                  <AppText variant="label" strong style={styles.undoText}>
                    {undoLabel}
                  </AppText>
                </Tap>
              ) : null}
            </View>
          ) : null}
          <Button
            title={isFixedExpense && repeatCount > 1 ? `${repeatCount}件を${submitLabel}` : submitLabel}
            onPress={handleSubmit}
            loading={loading}
            disabled={undoing}
          />
        </>
      }>
      {children}

      <View style={[styles.amount, shownError?.field === 'amount' && styles.invalid]}>
        <AppText color="body">金額</AppText>
        <AppText variant="figure" style={{ marginRight: -8 }}>
          ¥
        </AppText>
        <TextInput
          ref={amountRef}
          aria-label="金額"
          aria-invalid={shownError?.field === 'amount'}
          value={formatAmountInput(amount)}
          onChangeText={(text) => setAmount(parseAmountInput(text))}
          inputMode="numeric"
          autoComplete="off"
          placeholder="0"
          placeholderTextColor={colors.muted}
          style={styles.amountInput}
        />
      </View>

      {type === 'expense' && quickPicks.length > 0 ? (
        <View style={{ gap: 2 }}>
          <AppText variant="label" heading={2}>
            よく使う
          </AppText>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            style={styles.quick}
            contentContainerStyle={styles.quickContent}>
            {quickPicks.map((pick) => {
              const selected = category?.id === resolve(pick.categoryId)?.id && note.trim() === pick.note;
              return (
                <Tap
                  key={`${pick.categoryId}${pick.note}`}
                  label={`よく使う ${pick.name} ${pick.note}`.trim()}
                  selected={selected}
                  onPress={() => pickQuick(pick)}
                  style={[styles.quickPick, selected && styles.quickSelected]}>
                  <CategoryDot name={pick.parentName} />
                  <AppText variant="label">{pick.name}</AppText>
                  {pick.note ? (
                    <AppText variant="caption" color="body" numberOfLines={1} style={{ maxWidth: 120 }}>
                      {pick.note}
                    </AppText>
                  ) : null}
                </Tap>
              );
            })}
          </ScrollView>
        </View>
      ) : null}

      {isFixedExpense ? (
        <View style={styles.row}>
          <AppText variant="label" style={styles.rowLabel}>
            期間
          </AppText>
          <MonthField
            label="開始月"
            value={startDate}
            onChange={setStartDate}
            invalid={shownError?.field === 'period'}
          />
          <AppText>〜</AppText>
          <MonthField label="終了月" value={endDate} onChange={setEndDate} invalid={shownError?.field === 'period'} />
        </View>
      ) : (
        <View style={styles.row}>
          <AppText variant="label" style={styles.rowLabel}>
            日付
          </AppText>
          <Chip label="今日" selected={isDay(today)} onPress={() => changeDate(today)} />
          <Chip label="昨日" selected={isDay(yesterday)} onPress={() => changeDate(yesterday)} />
          <DateField label="日付" value={selectedDate} onChange={changeDate} />
        </View>
      )}

      {repeatRange ? (
        <View style={{ marginTop: -spacing.xxs }}>
          <RepeatInfo range={repeatRange} />
        </View>
      ) : null}
      {series && !isFixedExpense && !isDay(today) ? (
        <View aria-live="polite" style={styles.series}>
          <AppText variant="label" style={styles.seriesText}>
            {formatDay(toISODate(selectedDate))}のまま続けて入力
          </AppText>
          {series.count > 0 ? (
            <AppText color="body" style={styles.seriesText}>
              {series.count}件 {formatCurrency(series.total)} 保存
            </AppText>
          ) : null}
        </View>
      ) : null}

      <View style={{ gap: spacing.xs }}>
        <View style={styles.categoryHeader}>
          <AppText variant="label" heading={2}>
            カテゴリ
          </AppText>
          <AppText color="body" numberOfLines={1} style={{ flexShrink: 1 }}>
            {category && owner ? `${owner.name} › ${category.name}` : '未選択'}
          </AppText>
        </View>
        <ParentTabs
          parents={parents}
          value={openParent?.id ?? null}
          ownerId={owner?.id}
          onChange={(id) => setParentIds({ ...parentIds, [type]: id })}
        />
        <View style={[styles.children, shownError?.field === 'category' && styles.invalid]}>
          {childCategories.map((c) => (
            <View key={c.id} style={styles.child}>
              <Chip
                fill
                label={c.name}
                selected={category?.id === c.id}
                onPress={() => setCategoryIds({ ...categoryIds, [type]: c.id })}
              />
            </View>
          ))}
          {openParent && childCategories.length === 0 ? (
            <View style={styles.noChildren}>
              <AppText color="body">「{openParent.name}」にはまだカテゴリがありません。</AppText>
              <Button
                title="カテゴリを追加する"
                variant="secondary"
                onPress={() => router.navigate('/(tabs)/categories')}
              />
            </View>
          ) : null}
        </View>
        {canRepeat ? (
          <View style={styles.repeat}>
            <View style={{ flexDirection: 'row', gap: spacing.xxs }}>
              <Tap
                label="今回だけ"
                selected={!repeat}
                onPress={() => setRepeat(false)}
                style={[styles.repeatOption, !repeat && styles.repeatSelected]}>
                <AppText variant="label">今回だけ</AppText>
              </Tap>
              <Tap
                label="毎月くり返す"
                selected={repeat}
                onPress={startRepeat}
                style={[styles.repeatOption, repeat && styles.repeatSelected]}>
                <AppText variant="label">毎月くり返す</AppText>
              </Tap>
            </View>
            {repeat ? (
              <AppText color={repeatCount > 0 ? 'body' : 'danger'} aria-live="polite" style={styles.plan}>
                {repeatCount > 0
                  ? `${formatMonth(startDate)}〜${formatMonth(endDate)}の各月1日に、${repeatCount}件を登録します。`
                  : '終了月を開始月以降にしてください。'}
              </AppText>
            ) : null}
          </View>
        ) : null}
      </View>

      <View style={styles.row}>
        <AppText variant="label" style={styles.rowLabel}>
          メモ
        </AppText>
        <TextField aria-label="メモ" value={note} onChangeText={setNote} placeholder="任意" />
      </View>

      {onDelete ? (
        <View style={styles.links}>
          <Tap label="この記録を削除" onPress={onDelete} style={[styles.link, { flexShrink: 0 }]}>
            <Icon name="trash" size={18} color={colors.danger} />
            <AppText variant="label" color="danger">
              この記録を削除
            </AppText>
          </Tap>
          {onOpenTrend && category ? (
            <Tap
              label={`${category.name}の推移を見る`}
              onPress={() => onOpenTrend(category.id, values)}
              style={[styles.link, { flexShrink: 1, minWidth: 0, gap: 4 }]}>
              <AppText variant="label" numberOfLines={2} style={{ flexShrink: 1 }}>
                {category.name}の推移を見る
              </AppText>
              <Icon name="chevronRight" size={14} />
            </Tap>
          ) : null}
        </View>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  close: {
    width: layout.touchTarget,
    height: layout.touchTarget,
    marginRight: -10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  amount: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.base,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.card,
  },
  invalid: { borderColor: colors.danger },
  amountInput: {
    ...numeric,
    ...typography.figure,
    lineHeight: undefined,
    flex: 1,
    minWidth: 0,
    height: 62,
    padding: 0,
    color: colors.ink,
  },
  // 画面の端まで流して、続きがあることを見せる
  quick: { flexGrow: 0, marginHorizontal: -layout.contentPadding },
  quickContent: { paddingHorizontal: layout.contentPadding, gap: 6 },
  quickPick: {
    minHeight: layout.touchTarget,
    paddingHorizontal: spacing.sm,
    borderWidth: 1,
    borderColor: colors.controlLine,
    borderRadius: radius.control,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  quickSelected: { borderColor: colors.ink, backgroundColor: colors.selected },
  row: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  rowLabel: { width: 38 },
  categoryHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: spacing.sm,
    marginTop: spacing.xxs,
  },
  children: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    padding: 3,
    borderWidth: 1,
    borderColor: colors.group,
    borderRadius: radius.group,
    backgroundColor: colors.group,
  },
  child: { width: '33.333%', padding: 3 },
  noChildren: { flex: 1, padding: spacing.sm, gap: spacing.sm, alignItems: 'center' },
  repeat: { borderWidth: 1, borderColor: colors.line, borderRadius: radius.group, padding: 6, gap: 6 },
  repeatOption: {
    flex: 1,
    minHeight: layout.touchTarget,
    borderRadius: radius.control,
    alignItems: 'center',
    justifyContent: 'center',
  },
  repeatSelected: { backgroundColor: colors.selected },
  plan: { paddingHorizontal: 6, paddingBottom: 6 },
  series: {
    marginTop: -4,
    paddingVertical: 5,
    paddingHorizontal: spacing.sm,
    borderRadius: radius.control,
    backgroundColor: colors.selected,
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    columnGap: spacing.sm,
  },
  seriesText: { fontSize: 13 },
  saved: {
    minHeight: layout.touchTarget,
    marginTop: -spacing.xs,
    marginBottom: -spacing.xs,
    paddingVertical: spacing.xs,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  undo: { minHeight: layout.touchTarget, paddingHorizontal: 4, justifyContent: 'center', flexShrink: 0 },
  undoText: { textDecorationLine: 'underline' },
  links: { flexDirection: 'row', justifyContent: 'space-between', gap: spacing.sm },
  link: {
    minHeight: layout.touchTarget,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
});
