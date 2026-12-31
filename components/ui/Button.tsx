import { ActivityIndicator, StyleSheet, Text, TouchableOpacity, ViewStyle } from 'react-native';
import { colors, fonts, layout, radius, typography } from '@/constants/theme';
import { primaryButtonStyle } from './primaryButtonStyle';

type Variant = 'primary' | 'secondary' | 'danger' | 'ghost';

type Props = {
  title: string;
  onPress: () => void;
  variant?: Variant;
  disabled?: boolean;
  loading?: boolean;
  style?: ViewStyle;
};

export function Button({ title, onPress, variant = 'primary', disabled, loading, style }: Props) {
  const isDisabled = disabled || loading;
  const textStyle = textStyles[variant];
  return (
    <TouchableOpacity
      style={[styles.base, styles[variant], isDisabled && styles.disabled, style]}
      onPress={onPress}
      disabled={isDisabled}
      activeOpacity={0.85}
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityState={{ disabled: isDisabled }}>
      {loading ? (
        <ActivityIndicator color={textStyle.color} />
      ) : (
        <Text style={[styles.text, textStyle]}>{title}</Text>
      )}
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  base: {
    paddingVertical: 12,
    paddingHorizontal: 18,
    borderRadius: radius.control,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: layout.touchTarget,
  },
  primary: { ...primaryButtonStyle, minHeight: layout.primaryButtonHeight },
  secondary: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.controlLine,
  },
  danger: { backgroundColor: colors.surface, borderWidth: 1.5, borderColor: colors.danger },
  ghost: { backgroundColor: 'transparent' },
  disabled: { opacity: 0.5 },
  text: {
    fontFamily: fonts.sans,
    fontSize: typography.button.fontSize,
    fontWeight: typography.button.fontWeight,
  },
});

const textStyles = StyleSheet.create({
  primary: { color: colors.primaryButtonText, fontSize: typography.buttonLarge.fontSize },
  secondary: { color: colors.ink },
  danger: { color: colors.danger, fontWeight: '600' },
  ghost: { color: colors.ink },
});
