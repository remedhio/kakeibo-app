import { StyleSheet, View } from 'react-native';
import { colors, layout, radius, spacing } from '@/constants/theme';
import { AppText } from './AppText';
import { Tap } from './Tap';

type ChipProps = {
  label: string;
  selected: boolean;
  onPress: () => void;
  /** 並べて幅をそろえるとき。長い名前は2行にし、それでも入らなければ「…」で切る */
  fill?: boolean;
};

export function Chip({ label, selected, onPress, fill }: ChipProps) {
  return (
    <Tap
      onPress={onPress}
      selected={selected}
      label={label}
      style={[styles.chip, fill && styles.chipFill, selected && styles.chipSelected]}>
      <AppText variant="label" color={selected ? 'onInk' : 'ink'} numberOfLines={2} style={styles.chipText}>
        {label}
      </AppText>
    </Tap>
  );
}

/** 絞り込みや期間など、条件を選ぶボタン */
export function OptionChip({ label, selected, onPress, fill }: ChipProps) {
  return (
    <Tap
      onPress={onPress}
      selected={selected}
      label={label}
      style={[styles.chip, fill && { flex: 1 }, selected && styles.optionSelected]}>
      <AppText variant="label" style={{ fontSize: 13 }}>
        {label}
      </AppText>
    </Tap>
  );
}

type TypeToggleProps = {
  value: 'income' | 'expense';
  onChange: (value: 'income' | 'expense') => void;
  /** 横幅いっぱいに広げる */
  fill?: boolean;
};

const TYPE_OPTIONS = [
  { value: 'expense', label: '支出' },
  { value: 'income', label: '収入' },
] as const;

export function TypeToggle({ value, onChange, fill }: TypeToggleProps) {
  return (
    <View style={styles.toggleRow}>
      {TYPE_OPTIONS.map((option) => {
        const selected = option.value === value;
        return (
          <Tap
            key={option.value}
            onPress={() => onChange(option.value)}
            selected={selected}
            label={option.label}
            style={[styles.toggle, fill && { flex: 1 }, selected && { backgroundColor: colors.selected }]}>
            <AppText variant="body" color={selected ? 'ink' : 'body'} style={{ fontWeight: '500' }}>
              {option.label}
            </AppText>
          </Tap>
        );
      })}
    </View>
  );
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
  chipText: { textAlign: 'center', lineHeight: 18 },
  chipFill: { width: '100%', paddingHorizontal: 4 },
  chipSelected: { backgroundColor: colors.ink, borderColor: colors.ink },
  optionSelected: { backgroundColor: colors.selected, borderColor: colors.ink },
  toggleRow: { flexDirection: 'row', gap: spacing.xxs },
  toggle: {
    minHeight: layout.touchTarget,
    paddingHorizontal: spacing.base,
    borderRadius: radius.segment,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
