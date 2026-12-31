import { StyleSheet, Text } from 'react-native';
import { colors, fonts, typography } from '@/constants/theme';

type Props = {
  message?: string | null;
  tone?: 'error' | 'success';
};

/** 画面内のお知らせ。react-native-web では Alert.alert() が何もしないので、代わりにこれを使う */
export function Notice({ message, tone = 'error' }: Props) {
  if (!message) return null;
  return (
    <Text
      accessibilityRole="alert"
      accessibilityLiveRegion="polite"
      style={[styles.text, { color: tone === 'error' ? colors.danger : colors.success }]}>
      {message}
    </Text>
  );
}

const styles = StyleSheet.create({
  text: {
    fontFamily: fonts.sans,
    fontSize: typography.bodySm.fontSize,
    lineHeight: typography.bodySm.lineHeight,
    fontWeight: '500',
  },
});
