import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { colors, radius, spacing } from '@/constants/theme';

/** 薄い面のまとまり。header の下に、白い枠の中身を置く */
export function Group({ header, children }: { header: ReactNode; children?: ReactNode }) {
  return (
    <View style={styles.group}>
      <View style={styles.header}>{header}</View>
      {children}
    </View>
  );
}

export function GroupBody({ children }: { children: ReactNode }) {
  return <View style={styles.body}>{children}</View>;
}

/** GroupBody の2行目からに付ける区切り線 */
export const rowDivider = (index: number) => (index > 0 ? styles.divider : null);

const styles = StyleSheet.create({
  group: { backgroundColor: colors.group, borderRadius: radius.group, padding: 6, gap: 6 },
  header: {
    minHeight: 32,
    paddingHorizontal: spacing.xs,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.xs,
  },
  body: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.inner,
    paddingHorizontal: spacing.sm,
  },
  divider: { borderTopWidth: 1, borderTopColor: colors.line },
});
