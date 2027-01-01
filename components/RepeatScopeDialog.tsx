import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { AppText, Button, ModalSheet, Notice, Tap } from '@/components/ui';
import { colors, radius, spacing } from '@/constants/theme';
import type { RepeatScope } from '@/lib/repeat';

export type RepeatAction = 'update' | 'delete';

type Props = {
  /** 何の範囲を選ぶか。null なら出さない */
  action: RepeatAction | null;
  scope: RepeatScope | null;
  /** '家賃　¥92,000 → ¥95,000' */
  summary: string;
  /** 日付も変えているか */
  dateChanged?: boolean;
  /** 処理中の選択肢 */
  pending: 'one' | 'all' | null;
  error?: string | null;
  onSelect: (all: boolean) => void;
  onCancel: () => void;
};

/** くり返しの記録を、1件だけ直すか、その月から後ろをまとめて直すか。削除では、選ぶことを確認とする */
export function RepeatScopeDialog({ action, scope, summary, dateChanged, pending, error, onSelect, onCancel }: Props) {
  if (!action || !scope) return null;
  const deleting = action === 'delete';
  const cancel = () => {
    if (!pending) onCancel();
  };
  const notes = [
    scope.unchanged,
    !deleting && dateChanged ? `日付の変更は、${scope.month}の1件だけに反映します。` : null,
    deleting ? '削除すると元に戻せません。' : null,
  ];

  const option = (key: 'one' | 'all', title: string, detail: string) => (
    <Tap
      label={`${title} ${detail}`}
      onPress={() => onSelect(key === 'all')}
      disabled={!!pending}
      aria-busy={pending === key}
      style={[styles.option, deleting && { borderColor: colors.danger }, !!pending && { opacity: 0.5 }]}>
      <AppText variant="item" color={deleting ? 'danger' : 'ink'} style={styles.optionTitle}>
        {title}
      </AppText>
      {pending === key ? <ActivityIndicator color={colors.muted} /> : <AppText color="body">{detail}</AppText>}
    </Tap>
  );

  return (
    <ModalSheet visible title={deleting ? 'どこまで削除しますか？' : 'どこまで変更しますか？'} onClose={cancel}>
      <AppText variant="body" color="body">
        {summary}
      </AppText>
      <View style={{ gap: 10 }}>
        {option('one', `${scope.month}だけ`, '1件')}
        {option('all', `${scope.month}以降すべて`, `${scope.count}件（${scope.until}）`)}
        <AppText color="body" style={{ fontSize: 13 }}>
          {notes.filter(Boolean).join('')}
        </AppText>
      </View>
      <Notice message={error} />
      <Button title="キャンセル" variant="ghost" onPress={cancel} disabled={!!pending} />
    </ModalSheet>
  );
}

const styles = StyleSheet.create({
  option: {
    minHeight: 60,
    paddingVertical: spacing.xs,
    paddingHorizontal: 14,
    borderWidth: 1,
    borderColor: colors.inputLine,
    borderRadius: radius.inner,
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    alignContent: 'center',
    justifyContent: 'space-between',
    columnGap: spacing.sm,
  },
  optionTitle: { fontSize: 16 },
});
