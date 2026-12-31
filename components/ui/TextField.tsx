import { StyleSheet, Text, TextInput, TextInputProps, View } from 'react-native';
import { colors, fonts, layout, radius, spacing, typography } from '@/constants/theme';

type Props = TextInputProps & {
  label?: string;
  /** 枠を赤くする。理由の文章は、使う側で出す */
  invalid?: boolean;
};

export function TextField({ label, invalid, style, ...props }: Props) {
  return (
    <View style={[styles.wrap, !label && { flex: 1 }]}>
      {label ? <Text style={styles.label}>{label}</Text> : null}
      <TextInput
        aria-label={label}
        aria-invalid={invalid}
        placeholderTextColor={colors.muted}
        style={[styles.input, invalid ? styles.inputError : null, style]}
        {...props}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 6, minWidth: 0 },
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
});
