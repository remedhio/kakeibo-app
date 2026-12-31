import { StyleSheet, Text, View } from 'react-native';
import { colors, fonts, spacing, typography } from '@/constants/theme';
import { Button } from './Button';
import { ModalSheet } from './ModalSheet';
import { Notice } from './Notice';

type Props = {
  visible: boolean;
  title: string;
  message?: string;
  confirmLabel: string;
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
      {message ? <Text style={styles.message}>{message}</Text> : null}
      <Notice message={error} />
      <View style={styles.actions}>
        <Button title="キャンセル" variant="secondary" onPress={cancel} disabled={loading} style={{ flex: 1 }} />
        <Button title={confirmLabel} variant="danger" onPress={onConfirm} loading={loading} style={{ flex: 1 }} />
      </View>
    </ModalSheet>
  );
}

const styles = StyleSheet.create({
  message: {
    fontFamily: fonts.sans,
    fontSize: typography.bodyMd.fontSize,
    lineHeight: typography.bodyMd.lineHeight,
    color: colors.body,
  },
  actions: { flexDirection: 'row', gap: spacing.xs },
});
