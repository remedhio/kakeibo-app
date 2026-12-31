import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AppText,
  Button,
  EmptyState,
  ErrorState,
  Group,
  GroupBody,
  Icon,
  LoadingState,
  Notice,
  ParentTabs,
  Screen,
  Tap,
  TextField,
  TypeToggle,
  rowDivider,
} from '@/components/ui';
import { colors, layout, radius, spacing } from '@/constants/theme';
import { useCategories } from '@/hooks/useCategories';
import { deleteCategory, insertCategory, updateCategory, updateCategoryOrder } from '@/lib/api/categories';
import { fetchCategoryAmountTotals } from '@/lib/api/entries';
import { invalidateEntryData, queryKeys } from '@/lib/api/keys';
import type { EntryType } from '@/lib/api/types';
import { type CategoryRow, hasSiblingNameConflict } from '@/lib/categories';
import { failureMessage } from '@/lib/errors';
import { formatCurrency, sortParentCategories } from '@/lib/format';
import { UNCATEGORIZED, byOrder } from '@/lib/summary';
import { useAuth } from '@/providers/AuthProvider';

const DEFAULT_PARENT: Record<EntryType, string> = { expense: '変動費', income: '給料' };

/** 開いている行。id が null なら、新しく追加する行 */
type OpenRow = { id: string | null; mode: 'edit' | 'delete' } | null;

export default function CategoriesScreen() {
  const userId = useAuth().session?.user?.id;
  const queryClient = useQueryClient();
  const [type, setType] = useState<EntryType>('expense');
  const [parentId, setParentId] = useState<string | null>(null);
  const [openRow, setOpenRow] = useState<OpenRow>(null);

  const { data: categories = [], isLoading, isError, isFetching, refetch } = useCategories();
  const totalsQuery = useQuery({
    queryKey: queryKeys.categoryTotals(userId),
    queryFn: () => fetchCategoryAmountTotals(userId!),
    enabled: !!userId,
  });
  const totals = totalsQuery.data;

  const parents = sortParentCategories(
    categories.filter((c) => c.type === type && c.parent_id === null),
    type
  );
  const parent =
    parents.find((p) => p.id === parentId) ?? parents.find((p) => p.name === DEFAULT_PARENT[type]) ?? parents[0];
  const items = categories.filter((c) => parent && c.parent_id === parent.id).sort(byOrder);
  const groupTotal = items.reduce((sum, c) => sum + (totals?.byCategory.get(c.id) ?? 0), 0);
  const uncategorized = totals?.uncategorized[type] ?? 0;

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: queryKeys.categories(userId) });
    invalidateEntryData(queryClient);
  };

  const moveMutation = useMutation({
    mutationFn: ({ id, delta }: { id: string; delta: -1 | 1 }) => moveCategory(userId!, items, id, delta),
    // 途中で失敗しても一部の順番は変わっているので、必ず取り直す
    onSettled: () => queryClient.invalidateQueries({ queryKey: queryKeys.categories(userId) }),
  });

  const open = (row: OpenRow) => {
    moveMutation.reset();
    setOpenRow(row);
  };
  const close = () => open(null);
  const done = () => {
    invalidate();
    close();
  };

  return (
    <Screen
      title="カテゴリ管理"
      right={
        <Tap
          label="再読込"
          onPress={() => {
            refetch();
            totalsQuery.refetch();
          }}
          disabled={isFetching}
          style={[styles.reload, isFetching && { opacity: 0.5 }]}>
          <Icon name="refresh" size={16} />
          <AppText variant="label">再読込</AppText>
        </Tap>
      }>
      {isLoading ? <LoadingState /> : null}
      {isError ? <ErrorState onRetry={() => refetch()} /> : null}
      {!isLoading && !isError && categories.length === 0 ? (
        <EmptyState
          title="カテゴリがありません"
          message="再読込して親カテゴリを初期化してください。"
          actionLabel="ダッシュボードへ"
          actionHref="/(tabs)/"
        />
      ) : null}

      {parent && !isError ? (
        <>
          <TypeToggle
            fill
            value={type}
            onChange={(next) => {
              setType(next);
              setParentId(null);
              close();
            }}
          />
          <ParentTabs
            parents={parents}
            value={parent.id}
            onChange={(id) => {
              setParentId(id);
              close();
            }}
          />
          {totalsQuery.isError ? <Notice message="カテゴリの累計を取得できませんでした" /> : null}
          <Group
            header={
              <>
                <AppText variant="label" strong heading={2}>
                  {parent.name}
                </AppText>
                {totals ? (
                  <AppText color="body" style={{ fontSize: 13 }}>
                    累計 {formatCurrency(groupTotal)}
                  </AppText>
                ) : null}
              </>
            }>
            <GroupBody>
              {items.map((item, index) => {
                const total = totals?.byCategory.get(item.id) ?? 0;
                const mode = openRow?.id === item.id ? openRow.mode : null;
                return (
                  <View key={item.id} style={rowDivider(index)}>
                    {mode === null ? (
                      <Tap
                        label={`${item.name} を編集`}
                        expanded={false}
                        onPress={() => open({ id: item.id, mode: 'edit' })}
                        style={styles.row}>
                        <AppText variant="body" numberOfLines={1} style={{ flex: 1, minWidth: 0 }}>
                          {item.name}
                        </AppText>
                        {totals ? (
                          <AppText color="body">{total > 0 ? formatCurrency(total) : '記録なし'}</AppText>
                        ) : null}
                        <Icon name="chevronRight" size={14} color={colors.muted} />
                      </Tap>
                    ) : null}
                    {mode === 'edit' ? (
                      <CategoryEditor
                        item={item}
                        parent={parent}
                        categories={categories}
                        moveError={
                          moveMutation.isError ? failureMessage('並び替えに失敗しました', moveMutation.error) : null
                        }
                        canMoveUp={index > 0 && !moveMutation.isPending}
                        canMoveDown={index < items.length - 1 && !moveMutation.isPending}
                        onMove={(delta) => moveMutation.mutate({ id: item.id, delta })}
                        onDelete={() => open({ id: item.id, mode: 'delete' })}
                        onSaved={done}
                        onClose={close}
                      />
                    ) : null}
                    {mode === 'delete' ? (
                      <DeleteConfirm
                        item={item}
                        warning={
                          !totals
                            ? '記録があれば、消えずに「未分類」に移ります。'
                            : total > 0
                              ? `これまでの記録（${formatCurrency(total)}）は消えず、「未分類」に移ります。`
                              : 'このカテゴリの記録はありません。'
                        }
                        onDeleted={done}
                        onCancel={() => open({ id: item.id, mode: 'edit' })}
                      />
                    ) : null}
                  </View>
                );
              })}
              <View style={rowDivider(items.length)}>
                {openRow && openRow.id === null ? (
                  <CategoryEditor
                    parent={parent}
                    categories={categories}
                    nextOrder={items.reduce((max, c) => Math.max(max, c.order ?? -1), -1) + 1}
                    onSaved={done}
                    onClose={close}
                  />
                ) : (
                  <Tap
                    label={`${parent.name}に追加`}
                    onPress={() => open({ id: null, mode: 'edit' })}
                    style={[styles.row, { gap: 6 }]}>
                    <Icon name="plus" size={16} />
                    <AppText variant="label">{parent.name}に追加</AppText>
                  </Tap>
                )}
              </View>
            </GroupBody>
          </Group>
          {uncategorized > 0 ? (
            <View style={styles.uncategorized}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                <AppText variant="item" heading={2}>
                  {UNCATEGORIZED}
                </AppText>
                <AppText variant="item">{formatCurrency(uncategorized)}</AppText>
              </View>
              <AppText color="body">収支の一覧で記録を開くと、カテゴリを付け直せます。</AppText>
            </View>
          ) : null}
        </>
      ) : null}
    </Screen>
  );
}

async function moveCategory(userId: string, items: CategoryRow[], id: string, delta: -1 | 1) {
  const from = items.findIndex((c) => c.id === id);
  const to = from + delta;
  if (from < 0 || to < 0 || to >= items.length) return;

  const orders = items.map((c) => c.order);
  const valid = orders.every((o) => o != null) && new Set(orders).size === orders.length;
  if (!valid) {
    // 順番が未設定か重なっているときは、今の並びで番号を振ってから入れ替える
    for (let i = 0; i < items.length; i++) await updateCategoryOrder(userId, items[i].id, i);
  }
  const orderAt = (index: number) => (valid ? items[index].order : index);
  await updateCategoryOrder(userId, items[from].id, orderAt(to));
  await updateCategoryOrder(userId, items[to].id, orderAt(from));
}

type EditorProps = {
  /** 渡さなければ、新しく追加する */
  item?: CategoryRow;
  parent: CategoryRow;
  categories: CategoryRow[];
  /** 追加するときの並び順 */
  nextOrder?: number;
  moveError?: string | null;
  canMoveUp?: boolean;
  canMoveDown?: boolean;
  onMove?: (delta: -1 | 1) => void;
  onDelete?: () => void;
  onSaved: () => void;
  onClose: () => void;
};

function CategoryEditor({
  item,
  parent,
  categories,
  nextOrder = 0,
  moveError,
  canMoveUp,
  canMoveDown,
  onMove,
  onDelete,
  onSaved,
  onClose,
}: EditorProps) {
  const userId = useAuth().session?.user?.id;
  const [name, setName] = useState(item?.name ?? '');
  const [attempted, setAttempted] = useState(false);

  const saveMutation = useMutation({
    mutationFn: () =>
      item
        ? updateCategory(userId!, item.id, { name: name.trim(), type: item.type, parent_id: parent.id })
        : insertCategory({ userId: userId!, name, type: parent.type, parentId: parent.id, order: nextOrder }),
    onSuccess: onSaved,
  });

  const inputError = !name.trim()
    ? '名前を入力してください'
    : hasSiblingNameConflict(categories, { parentId: parent.id, name, excludeId: item?.id })
      ? '同じ親カテゴリ内に同名のカテゴリがあります'
      : null;
  const shownError = attempted ? inputError : null;

  const save = () => {
    setAttempted(true);
    if (inputError || saveMutation.isPending) return;
    if (item && item.name === name.trim()) onClose();
    else saveMutation.mutate();
  };

  return (
    <View style={styles.editor}>
      <TextField
        label="名前"
        value={name}
        onChangeText={setName}
        onSubmitEditing={save}
        autoFocus={!item}
        invalid={!!shownError}
      />
      <Notice
        message={
          shownError ??
          (saveMutation.isError ? failureMessage('保存に失敗しました', saveMutation.error) : moveError)
        }
      />
      <View style={styles.actions}>
        {onMove ? (
          <>
            <Tap
              label="上へ移動"
              disabled={!canMoveUp}
              onPress={() => onMove(-1)}
              style={[styles.move, !canMoveUp && styles.disabled]}>
              <Icon name="arrowUp" size={16} />
            </Tap>
            <Tap
              label="下へ移動"
              disabled={!canMoveDown}
              onPress={() => onMove(1)}
              style={[styles.move, !canMoveDown && styles.disabled]}>
              <Icon name="arrowDown" size={16} />
            </Tap>
          </>
        ) : null}
        <View style={{ flex: 1 }} />
        {onDelete ? (
          <Tap label="削除" onPress={onDelete} style={styles.delete}>
            <AppText variant="label" color="danger">
              削除
            </AppText>
          </Tap>
        ) : (
          <Button title="キャンセル" variant="ghost" onPress={onClose} />
        )}
        <Button title={item ? '更新' : '追加する'} variant="secondary" onPress={save} loading={saveMutation.isPending} />
      </View>
    </View>
  );
}

type DeleteProps = { item: CategoryRow; warning: string; onDeleted: () => void; onCancel: () => void };

function DeleteConfirm({ item, warning, onDeleted, onCancel }: DeleteProps) {
  const userId = useAuth().session?.user?.id;
  const mutation = useMutation({ mutationFn: () => deleteCategory(userId!, item.id), onSuccess: onDeleted });
  return (
    <View role="alertdialog" aria-label="削除の確認" style={styles.editor}>
      <View style={{ gap: 4 }}>
        <AppText variant="item">「{item.name}」を削除しますか？</AppText>
        <AppText color="body">{warning}</AppText>
      </View>
      <Notice message={mutation.isError ? failureMessage('削除に失敗しました', mutation.error) : null} />
      <View style={styles.actions}>
        <Button
          title="キャンセル"
          variant="secondary"
          onPress={onCancel}
          disabled={mutation.isPending}
          style={{ flex: 1 }}
        />
        <Button
          title="削除する"
          variant="danger"
          onPress={() => mutation.mutate()}
          loading={mutation.isPending}
          style={{ flex: 1 }}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  reload: { minHeight: layout.touchTarget, flexDirection: 'row', alignItems: 'center', gap: 6 },
  row: { minHeight: 46, flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  editor: { paddingVertical: spacing.sm, gap: spacing.xs },
  actions: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  move: {
    width: layout.touchTarget,
    height: layout.touchTarget,
    borderWidth: 1,
    borderColor: colors.controlLine,
    borderRadius: radius.control,
    alignItems: 'center',
    justifyContent: 'center',
  },
  disabled: { opacity: 0.4 },
  delete: { minHeight: layout.touchTarget, paddingHorizontal: spacing.sm, justifyContent: 'center' },
  uncategorized: {
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.group,
    paddingVertical: 12,
    paddingHorizontal: 14,
    gap: 4,
  },
});
