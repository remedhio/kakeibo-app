import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { colors, fonts, layout, numeric, radius, spacing, typography } from '@/constants/theme';

type ChipProps = {
  label: string;
  selected?: boolean;
  onPress: () => void;
  subtitle?: string;
  invalid?: boolean;
};

export function Chip({ label, selected, onPress, subtitle, invalid }: ChipProps) {
  return (
    <TouchableOpacity
      onPress={onPress}
      style={[styles.chip, invalid && { borderColor: colors.danger }, selected && styles.chipSelected]}
      activeOpacity={0.85}
      accessibilityRole="button"
      accessibilityState={{ selected: !!selected }}
      accessibilityLabel={subtitle ? `${label} ${subtitle}` : label}>
      <Text style={[styles.label, selected && styles.textSelected]} numberOfLines={1}>
        {label}
      </Text>
      {subtitle ? (
        <Text style={[styles.subtitle, selected && styles.textSelected]} numberOfLines={1}>
          {subtitle}
        </Text>
      ) : null}
    </TouchableOpacity>
  );
}

type TypeToggleProps = {
  value: 'income' | 'expense';
  onChange: (value: 'income' | 'expense') => void;
};

const TYPE_OPTIONS = [
  { value: 'expense', label: '支出' },
  { value: 'income', label: '収入' },
] as const;

export function TypeToggle({ value, onChange }: TypeToggleProps) {
  return (
    <View style={styles.toggleRow}>
      {TYPE_OPTIONS.map((option) => {
        const selected = option.value === value;
        return (
          <Pressable
            key={option.value}
            onPress={() => onChange(option.value)}
            style={[styles.toggle, selected && { backgroundColor: colors.selected }]}
            accessibilityRole="button"
            accessibilityState={{ selected }}
            accessibilityLabel={option.label}>
            <Text style={[styles.toggleLabel, selected && { color: colors.ink }]}>{option.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

type ChipRowProps = {
  children: ReactNode;
};

/** カテゴリなどを折り返して全部見える行 */
export function ChipScrollRow({ children }: ChipRowProps) {
  return <View style={styles.wrapRow}>{children}</View>;
}

const styles = StyleSheet.create({
  chip: {
    borderWidth: 1,
    borderColor: colors.controlLine,
    backgroundColor: colors.surface,
    borderRadius: radius.control,
    paddingHorizontal: spacing.sm,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: layout.touchTarget,
  },
  chipSelected: { backgroundColor: colors.ink, borderColor: colors.ink },
  label: {
    fontFamily: fonts.sans,
    fontSize: typography.label.fontSize,
    fontWeight: typography.label.fontWeight,
    color: colors.ink,
  },
  subtitle: {
    ...numeric,
    fontSize: typography.caption.fontSize,
    color: colors.body,
  },
  textSelected: { color: colors.onInk },
  toggleRow: { flexDirection: 'row', gap: spacing.xxs },
  toggle: {
    flex: 1,
    height: layout.touchTarget,
    borderRadius: radius.segment,
    alignItems: 'center',
    justifyContent: 'center',
  },
  toggleLabel: {
    fontFamily: fonts.sans,
    fontSize: typography.buttonLarge.fontSize,
    fontWeight: typography.buttonLarge.fontWeight,
    color: colors.body,
  },
  wrapRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    alignItems: 'flex-start',
  },
});
