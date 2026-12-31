import { StyleSheet, Text, TextInput, TextInputProps, View } from 'react-native';
import { colors, fonts, layout, radius, spacing, typography } from '@/constants/theme';

type Props = TextInputProps & {
  label?: string;
  error?: string;
  /** 枠だけを赤くする（文章は別の場所に出すとき） */
  invalid?: boolean;
};

export function TextField({ label, error, invalid, style, ...props }: Props) {
  return (
    <View style={styles.wrap}>
      {label ? <Text style={styles.label}>{label}</Text> : null}
      <TextInput
        placeholderTextColor={colors.muted}
        style={[styles.input, error || invalid ? styles.inputError : null, style]}
        {...props}
      />
      {error ? <Text style={styles.error}>{error}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 6 },
  label: {
    fontFamily: fonts.sans,
    fontSize: typography.label.fontSize,
    fontWeight: typography.label.fontWeight,
    color: colors.ink,
  },
  input: {
    borderWidth: 1,
    borderColor: colors.inputLine,
    borderRadius: radius.control,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.sm,
    minHeight: layout.touchTarget,
    fontFamily: fonts.sans,
    fontSize: typography.input.fontSize,
    backgroundColor: colors.surface,
    color: colors.ink,
  },
  inputError: { borderColor: colors.danger },
  error: {
    fontFamily: fonts.sans,
    fontSize: typography.caption.fontSize,
    color: colors.danger,
  },
});
