import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { colors, layout, radius, spacing, typography } from '@/constants/theme';
import { useIsWide } from '@/hooks/useIsCompact';
import { addMonths, formatMonth } from '@/lib/format';
import { AppText } from './AppText';
import { Icon } from './Icon';
import { ModalSheet } from './ModalSheet';
import { Tap } from './Tap';

type Props = { value: Date; onChange: (month: Date) => void };

/** ブラウザの月選択は使えない環境があるので、どこでも同じものを出す */
function MonthSheet({ value, onChange, onClose }: Props & { onClose: () => void }) {
  const [year, setYear] = useState(value.getFullYear());
  return (
    <ModalSheet visible title="月を選ぶ" onClose={onClose}>
      <View style={styles.year}>
        <Tap label="前の年" onPress={() => setYear(year - 1)} style={styles.arrow}>
          <Icon name="chevronLeft" size={16} />
        </Tap>
        <AppText variant="item">{year}年</AppText>
        <Tap label="次の年" onPress={() => setYear(year + 1)} style={styles.arrow}>
          <Icon name="chevronRight" size={16} />
        </Tap>
      </View>
      <View style={styles.months}>
        {Array.from({ length: 12 }, (_, i) => {
          const selected = value.getFullYear() === year && value.getMonth() === i;
          return (
            <View key={i} style={styles.monthCell}>
              <Tap
                label={`${year}年${i + 1}月`}
                selected={selected}
                onPress={() => {
                  onChange(new Date(year, i, 1));
                  onClose();
                }}
                style={[styles.month, selected && styles.monthSelected]}>
                <AppText variant="label" color={selected ? 'onInk' : 'ink'}>
                  {i + 1}月
                </AppText>
              </Tap>
            </View>
          );
        })}
      </View>
    </ModalSheet>
  );
}

/** 前の月・次の月へ送る。真ん中を押すと月を選べる */
export function MonthStepper({ value, onChange }: Props) {
  const [open, setOpen] = useState(false);
  const height = useIsWide() ? layout.smallControl : layout.touchTarget;
  const arrow = { width: height, height };
  return (
    <View style={styles.stepper}>
      <Tap label="前の月" onPress={() => onChange(addMonths(value, -1))} style={[styles.arrow, arrow]}>
        <Icon name="chevronLeft" size={16} />
      </Tap>
      <Tap label={`${formatMonth(value)}（月を選ぶ）`} onPress={() => setOpen(true)} style={[styles.current, { height }]}>
        <AppText variant="label">{formatMonth(value)}</AppText>
      </Tap>
      <Tap label="次の月" onPress={() => onChange(addMonths(value, 1))} style={[styles.arrow, arrow]}>
        <Icon name="chevronRight" size={16} />
      </Tap>
      {open ? <MonthSheet value={value} onChange={onChange} onClose={() => setOpen(false)} /> : null}
    </View>
  );
}

/** 入力欄としての月 */
export function MonthField({ label, value, onChange, invalid }: Props & { label: string; invalid?: boolean }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Tap
        label={`${label} ${formatMonth(value)}`}
        onPress={() => setOpen(true)}
        style={[styles.field, invalid && { borderColor: colors.danger }]}>
        <AppText numberOfLines={1} style={{ fontSize: typography.label.fontSize }}>
          {formatMonth(value)}
        </AppText>
      </Tap>
      {open ? <MonthSheet value={value} onChange={onChange} onClose={() => setOpen(false)} /> : null}
    </>
  );
}

const styles = StyleSheet.create({
  stepper: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.control,
    backgroundColor: colors.surface,
  },
  arrow: {
    width: layout.touchTarget,
    height: layout.touchTarget,
    alignItems: 'center',
    justifyContent: 'center',
  },
  current: { justifyContent: 'center' },
  field: {
    flex: 1,
    minWidth: 0,
    minHeight: layout.touchTarget,
    paddingHorizontal: spacing.xs,
    borderWidth: 1,
    borderColor: colors.inputLine,
    borderRadius: radius.control,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  year: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.base },
  months: { flexDirection: 'row', flexWrap: 'wrap', margin: -3 },
  monthCell: { width: '33.333%', padding: 3 },
  month: {
    minHeight: layout.touchTarget,
    borderWidth: 1,
    borderColor: colors.controlLine,
    borderRadius: radius.control,
    alignItems: 'center',
    justifyContent: 'center',
  },
  monthSelected: { backgroundColor: colors.ink, borderColor: colors.ink },
});
