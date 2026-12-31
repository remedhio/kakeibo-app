import type { ReactNode } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { AppText, Icon } from '@/components/ui';
import { gradientStyle } from '@/components/ui/primaryButtonStyle';
import { colors, radius, spacing } from '@/constants/theme';

/** ログイン前の画面の枠 */
export function AuthPanel({ subtitle, children }: { subtitle: string; children: ReactNode }) {
  return (
    <ScrollView style={styles.root} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <View style={styles.panel}>
        <View>
          <View style={styles.mark}>
            <Icon name="wallet" size={24} color={colors.onInk} strokeWidth={1.8} />
          </View>
          <AppText variant="figure" heading={1} style={{ letterSpacing: -0.5 }}>
            家計簿
          </AppText>
          <AppText variant="body" color="body" style={{ marginTop: 4 }}>
            {subtitle}
          </AppText>
        </View>
        {children}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, ...gradientStyle(colors.menuLeft, colors.menuRight, 90) },
  content: { flexGrow: 1, justifyContent: 'center', paddingHorizontal: 24, paddingTop: 24, paddingBottom: 60 },
  panel: { width: '100%', maxWidth: 420, alignSelf: 'center', gap: 20 },
  mark: {
    ...gradientStyle(colors.brandMarkTop, colors.brandMarkBottom),
    width: 44,
    height: 44,
    marginBottom: spacing.base,
    borderRadius: radius.inner,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
