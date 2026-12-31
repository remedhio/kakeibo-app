import { StyleSheet, View } from 'react-native';
import { spacing } from '@/constants/theme';
import { AppText } from './AppText';
import { Button } from './Button';
import { ModalSheet } from './ModalSheet';
import { Notice } from './Notice';

type Props = {
  visible: boolean;
  title: string;
  message?: string;
  confirmLabel: string;
  cancelLabel?: string;
  loading?: boolean;
  error?: string | null;
  onConfirm: () => void;
  onCancel: () => void;
};

/** 取り消せない操作の確認。失敗したときは閉じずに理由を出す */
export function ConfirmDialog({
  visible,
  title,
  message,
  confirmLabel,
  cancelLabel = 'キャンセル',
  loading,
  error,
  onConfirm,
  onCancel,
}: Props) {
  const cancel = () => {
    if (!loading) onCancel();
  };
  return (
    <ModalSheet visible={visible} title={title} onClose={cancel}>
      {message ? (
        <AppText variant="body" color="body">
          {message}
        </AppText>
      ) : null}
      <Notice message={error} />
      <View style={styles.actions}>
        <Button title={cancelLabel} variant="secondary" onPress={cancel} disabled={loading} style={styles.action} />
        <Button title={confirmLabel} variant="danger" onPress={onConfirm} loading={loading} style={styles.action} />
      </View>
    </ModalSheet>
  );
}

type DiscardProps = { visible: boolean; onDiscard: () => void; onCancel: () => void };

/** 保存していない変更を捨ててよいかの確認 */
export function DiscardDialog({ visible, onDiscard, onCancel }: DiscardProps) {
  return (
    <ConfirmDialog
      visible={visible}
      title="保存していない変更があります"
      message="変更を捨てると、元に戻せません。"
      confirmLabel="変更を捨てる"
      cancelLabel="編集を続ける"
      onConfirm={onDiscard}
      onCancel={onCancel}
    />
  );
}

const styles = StyleSheet.create({
  actions: { flexDirection: 'row', gap: spacing.sm },
  action: { flex: 1, minHeight: 48 },
});
