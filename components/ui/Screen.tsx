import type { ReactNode, Ref } from 'react';
import { Platform, ScrollView, StyleSheet, View, type ViewStyle } from 'react-native';
import { useIsFocused } from '@react-navigation/native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, fonts, layout, spacing } from '@/constants/theme';
import { useIsWide } from '@/hooks/useIsCompact';
import { useKeyboardInset } from '@/hooks/useKeyboard';
import { AppText } from './AppText';
import { Icon } from './Icon';
import { primaryButtonStyle } from './primaryButtonStyle';
import { Tap } from './Tap';

type Props = {
  title: string;
  /** 画面名に添える文字 */
  titleNote?: string;
  /** 見出しの左端。画面名の代わりに置くときは hideTitle も渡す */
  left?: ReactNode;
  hideTitle?: boolean;
  /** 見出しの右側 */
  right?: ReactNode;
  /** スクロールせず、下に固定する部分 */
  footer?: ReactNode;
  /** PC版の見出しに「記録を追加」を出さない */
  hideAdd?: boolean;
  /** PC版で、中身を幅いっぱいに広げる */
  fluid?: boolean;
  scrollRef?: Ref<ScrollView>;
  children: ReactNode;
};

/** Web版ではタブの裏の画面も残っていて、Tabキーで入れてしまうので隠す */
const BEHIND = Platform.select<object>({ web: { visibility: 'hidden' }, default: {} }) as ViewStyle;

/** タブの中の画面の枠。見出し、スクロールする中身、下に固定する部分からなる */
export function Screen({
  title,
  titleNote,
  left,
  hideTitle,
  right,
  footer,
  hideAdd,
  fluid,
  scrollRef,
  children,
}: Props) {
  const wide = useIsWide();
  const insets = useSafeAreaInsets();
  const focused = useIsFocused();
  const keyboardInset = useKeyboardInset();
  const width = wide && !fluid ? styles.readable : null;

  return (
    <View style={[styles.root, { paddingTop: insets.top, paddingBottom: keyboardInset }, !focused && BEHIND]}>
      <View style={[styles.header, wide && styles.headerWide]}>
        {left}
        {hideTitle ? null : (
          <View style={styles.title}>
            <AppText variant="title" heading={1} numberOfLines={1} style={{ flexShrink: 1 }}>
              {title}
            </AppText>
            {titleNote ? <AppText color="body">{titleNote}</AppText> : null}
          </View>
        )}
        <View style={styles.spacer} />
        {right}
        {wide && !hideAdd ? (
          <Tap label="記録を追加" onPress={() => router.navigate('/(tabs)/add')} style={styles.add}>
            <Icon name="plus" size={15} color={colors.primaryButtonText} strokeWidth={1.8} />
            <AppText color="primaryButtonText" style={styles.addText}>
              記録を追加
            </AppText>
          </Tap>
        ) : null}
      </View>
      <ScrollView
        ref={scrollRef}
        style={styles.scroll}
        contentContainerStyle={[styles.content, wide && styles.contentWide, width]}
        keyboardShouldPersistTaps="handled">
        {children}
      </ScrollView>
      {footer ? (
        <View style={styles.footer}>
          <View style={[styles.footerInner, wide && styles.footerWide, width]}>{footer}</View>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.canvas },
  header: {
    minHeight: 60,
    paddingVertical: spacing.xs,
    paddingHorizontal: layout.contentPadding,
    borderBottomWidth: 1,
    borderBottomColor: colors.line,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xxs,
  },
  headerWide: { minHeight: 56, paddingHorizontal: layout.contentPaddingWide, gap: spacing.sm },
  title: { flexDirection: 'row', alignItems: 'baseline', gap: spacing.xs, flexShrink: 1, minWidth: 0 },
  spacer: { flexGrow: 1 },
  add: {
    ...primaryButtonStyle,
    height: layout.smallControl,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  addText: { fontFamily: fonts.control, fontSize: 13, fontWeight: '500' },
  scroll: { flex: 1 },
  content: {
    padding: layout.contentPadding,
    paddingBottom: spacing.lg,
    gap: spacing.sm,
  },
  contentWide: { paddingHorizontal: layout.contentPaddingWide, paddingTop: 20, paddingBottom: spacing.xl },
  readable: { width: '100%', maxWidth: layout.maxWidth },
  footer: { borderTopWidth: 1, borderTopColor: colors.line },
  footerInner: { paddingVertical: 10, paddingHorizontal: layout.contentPadding, gap: spacing.xs },
  footerWide: { paddingHorizontal: layout.contentPaddingWide },
});
