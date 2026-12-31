import type { ReactNode } from 'react';
import { Modal, ScrollView, StyleSheet, View } from 'react-native';
import { colors, layout, radius, spacing } from '@/constants/theme';
import { useIsCompact } from '@/hooks/useIsCompact';
import { AppText } from './AppText';
import { Icon } from './Icon';
import { Tap } from './Tap';

type Props = {
  visible: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
};

export function ModalSheet({ visible, title, onClose, children }: Props) {
  const compact = useIsCompact();
  return (
    <Modal aria-label={title} visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={[styles.overlay, compact && styles.overlayCompact]}>
        <View style={[styles.sheet, compact && styles.sheetCompact]}>
          <View style={styles.header}>
            <AppText variant="title" heading={2} style={{ flex: 1 }}>
              {title}
            </AppText>
            <Tap onPress={onClose} style={styles.closeBtn} label="閉じる">
              <Icon name="close" />
            </Tap>
          </View>
          <ScrollView
            style={styles.body}
            contentContainerStyle={styles.bodyContent}
            keyboardShouldPersistTaps="handled">
            {children}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: colors.overlay,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.lg,
  },
  overlayCompact: {
    padding: 0,
    justifyContent: 'flex-end',
  },
  sheet: {
    width: '100%',
    maxWidth: 560,
    maxHeight: '85%',
    backgroundColor: colors.surface,
    borderRadius: radius.card,
    overflow: 'hidden',
  },
  sheetCompact: {
    maxWidth: '100%',
    maxHeight: '92%',
    borderBottomLeftRadius: 0,
    borderBottomRightRadius: 0,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.base,
    paddingVertical: spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: colors.line,
    minHeight: layout.touchTarget + 8,
  },
  closeBtn: {
    width: layout.touchTarget,
    height: layout.touchTarget,
    alignItems: 'center',
    justifyContent: 'center',
  },
  body: { flexGrow: 0 },
  bodyContent: { padding: spacing.base, gap: spacing.base, paddingBottom: spacing.xl },
});
