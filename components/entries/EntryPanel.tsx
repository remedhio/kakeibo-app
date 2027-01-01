import { createElement, type CSSProperties, type ReactNode } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';
import { RepeatInfo } from '@/components/RepeatInfo';
import { RepeatScopeDialog } from '@/components/RepeatScopeDialog';
import { AppText, Button, DateField, ErrorState, Icon, LoadingState, Notice, Tap } from '@/components/ui';
import { colors, fonts, layout, numeric, radius, spacing, typography } from '@/constants/theme';
import type { EntryPanelState } from '@/hooks/useEntryPanel';
import type { CategoryRow } from '@/lib/categories';
import { parseAmountInput } from '@/lib/entryForm';
import { sortParentCategories, toISODate } from '@/lib/format';
import { repeatSummary } from '@/lib/repeat';
import { UNCATEGORIZED, byOrder } from '@/lib/summary';

type Props = {
  panel: EntryPanelState;
  categories: CategoryRow[];
  onOpenTrend: (categoryId: string) => void;
};

/** Web のPC版で、収支の表の横に出す編集欄 */
export function EntryPanel({ panel, categories, onOpenTrend }: Props) {
  const { saved, draft, inputError, repeat } = panel;
  if (!saved || !draft) return null;
  const category = categories.find((c) => c.id === draft.categoryId);
  const amountInvalid = inputError?.field === 'amount';

  const header = (
    <View style={styles.header}>
      <AppText variant="section" heading={2}>
        記録を編集
      </AppText>
      <Tap label="閉じる" onPress={panel.close} style={styles.close}>
        <Icon name="close" size={18} />
      </Tap>
    </View>
  );

  if (!repeat.ready) {
    return (
      <View role="region" aria-label="記録を編集" style={styles.card}>
        {header}
        {repeat.isError ? <ErrorState onRetry={() => repeat.refetch()} /> : <LoadingState />}
      </View>
    );
  }

  return (
    <View role="region" aria-label="記録を編集" style={styles.card}>
      {header}
      <Field label="金額">
        <View style={[styles.amount, amountInvalid && { borderColor: colors.danger }]}>
          <AppText variant="subFigure">¥</AppText>
          <TextInput
            aria-label="金額"
            aria-invalid={amountInvalid}
            value={draft.amount && Number(draft.amount).toLocaleString('ja-JP')}
            onChangeText={(text) => panel.edit({ amount: parseAmountInput(text) })}
            inputMode="numeric"
            autoComplete="off"
            style={styles.amountInput}
          />
        </View>
      </Field>
      <Field label="日付">
        <View style={{ flexDirection: 'row' }}>
          <DateField
            label="日付"
            value={new Date(`${draft.happenedOn}T00:00:00`)}
            onChange={(date) => panel.edit({ happenedOn: toISODate(date) })}
            height={layout.panelControl}
          />
        </View>
      </Field>
      {repeat.range ? <RepeatInfo range={repeat.range} /> : null}
      <Field label="カテゴリ">
        <CategorySelect
          categories={categories}
          value={draft.categoryId}
          invalid={inputError?.field === 'category'}
          onChange={({ id, type }) => panel.edit({ categoryId: id, type })}
        />
      </Field>
      <Field label="メモ">
        <TextInput
          aria-label="メモ"
          value={draft.note}
          onChangeText={(note) => panel.edit({ note })}
          placeholder="任意"
          placeholderTextColor={colors.muted}
          style={styles.note}
        />
      </Field>

      {panel.asking ? (
        <View role="alertdialog" aria-label="削除の確認">
          <AppText strong>この記録を削除しますか？</AppText>
          <AppText color="body">削除すると元に戻せません。</AppText>
          <Notice message={panel.error} />
          <View style={styles.actions}>
            <Button
              title="キャンセル"
              variant="secondary"
              onPress={() => panel.askDelete(false)}
              disabled={panel.deleting}
              style={styles.action}
            />
            <Button
              title="削除する"
              variant="danger"
              onPress={panel.remove}
              loading={panel.deleting}
              style={styles.action}
            />
          </View>
        </View>
      ) : (
        <View style={{ gap: spacing.xs }}>
          <Notice message={inputError?.message ?? (panel.scoping ? null : panel.error)} />
          <Button title="更新" variant="secondary" onPress={panel.update} loading={panel.updating && !panel.scoping} style={styles.update} />
          <View style={styles.links}>
            {category ? (
              <Tap label={`${category.name}の推移を見る`} onPress={() => onOpenTrend(category.id)} style={styles.trend}>
                <AppText variant="label" numberOfLines={1} style={{ flexShrink: 1 }}>
                  {category.name}の推移
                </AppText>
                <Icon name="chevronRight" size={14} />
              </Tap>
            ) : (
              <View />
            )}
            <Tap
              label="この記録を削除"
              onPress={() => panel.askDelete(true)}
              disabled={panel.updating}
              style={styles.link}>
              <AppText variant="label" color="danger">
                削除
              </AppText>
            </Tap>
          </View>
        </View>
      )}

      <RepeatScopeDialog
        action={panel.scoping}
        scope={repeat.scope}
        summary={repeatSummary(categories, saved, panel.scoping === 'delete' ? saved : draft)}
        dateChanged={draft.happenedOn !== saved.happenedOn}
        pending={panel.scopePending}
        error={panel.error}
        onSelect={panel.selectScope}
        onCancel={panel.cancelScope}
      />
    </View>
  );
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <View style={{ gap: 6 }}>
      <AppText variant="label">{label}</AppText>
      {children}
    </View>
  );
}

type SelectProps = {
  categories: CategoryRow[];
  value: string | null;
  invalid?: boolean;
  onChange: (category: CategoryRow) => void;
};

/** 親カテゴリごとにまとめた選択欄。収入のカテゴリを選ぶと、記録も収入に変わる */
function CategorySelect({ categories, value, invalid, onChange }: SelectProps) {
  const parents = (['expense', 'income'] as const).flatMap((type) =>
    sortParentCategories(
      categories.filter((c) => c.type === type && c.parent_id === null),
      type
    )
  );
  const option = (c: CategoryRow) => createElement('option', { key: c.id, value: c.id }, c.name);
  return createElement(
    'select',
    {
      'aria-label': 'カテゴリ',
      'aria-invalid': invalid,
      value: value ?? '',
      onChange: (e: { target: { value: string } }) => {
        const next = categories.find((c) => c.id === e.target.value);
        if (next) onChange(next);
      },
      style: { ...selectStyle, borderColor: invalid ? colors.danger : colors.inputLine },
    },
    value ? null : createElement('option', { value: '', disabled: true }, UNCATEGORIZED),
    // 子カテゴリを分ける前の、親カテゴリに直接付いた記録
    categories.filter((c) => c.id === value && c.parent_id === null).map(option),
    parents.map((parent) => {
      const children = categories.filter((c) => c.parent_id === parent.id).sort(byOrder);
      return children.length
        ? createElement('optgroup', { key: parent.id, label: parent.name }, children.map(option))
        : null;
    })
  );
}

const selectStyle: CSSProperties = {
  width: '100%',
  height: layout.panelControl,
  boxSizing: 'border-box',
  padding: `0 ${spacing.sm}px`,
  borderWidth: 1,
  borderStyle: 'solid',
  borderRadius: radius.control,
  background: colors.surface,
  color: colors.ink,
  fontFamily: fonts.sans,
  fontSize: typography.input.fontSize,
};

const styles = StyleSheet.create({
  card: {
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.card,
    backgroundColor: colors.surface,
    paddingTop: 14,
    paddingHorizontal: spacing.base,
    paddingBottom: spacing.base,
    gap: 14,
  },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  close: {
    width: layout.smallControl,
    height: layout.smallControl,
    marginRight: -8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  amount: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    paddingHorizontal: spacing.sm,
    borderWidth: 1,
    borderColor: colors.inputLine,
    borderRadius: radius.control,
  },
  amountInput: {
    ...numeric,
    ...typography.subFigure,
    lineHeight: undefined,
    flex: 1,
    minWidth: 0,
    height: 46,
    padding: 0,
    color: colors.ink,
  },
  note: {
    height: layout.panelControl,
    paddingHorizontal: spacing.sm,
    borderWidth: 1,
    borderColor: colors.inputLine,
    borderRadius: radius.control,
    fontFamily: fonts.sans,
    fontSize: typography.input.fontSize,
    color: colors.ink,
  },
  actions: { flexDirection: 'row', gap: spacing.xs, marginTop: 10 },
  action: { flex: 1, minHeight: layout.panelControl, paddingVertical: 0 },
  update: { minHeight: layout.panelControl, paddingVertical: 0, borderColor: colors.ink },
  links: { flexDirection: 'row', justifyContent: 'space-between', gap: spacing.sm },
  link: { minHeight: layout.smallControl, justifyContent: 'center', flexShrink: 0 },
  trend: {
    minHeight: layout.smallControl,
    minWidth: 0,
    flexShrink: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xxs,
  },
});
