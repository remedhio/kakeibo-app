import { createElement, type CSSProperties } from 'react';
import { StyleSheet, View } from 'react-native';
import { colors, fonts, layout, radius, spacing, typography } from '@/constants/theme';
import { toISODate } from '@/lib/format';

export type DateFieldProps = {
  /** 読み上げ用の名前。見える見出しは、使う側で置く */
  label: string;
  value: Date;
  onChange: (date: Date) => void;
  height?: number;
};

export function DateField({ label, value, onChange, height = layout.touchTarget }: DateFieldProps) {
  return (
    <View style={styles.wrap}>
      {createElement('input', {
        type: 'date',
        'aria-label': label,
        value: toISODate(value),
        onChange: (e: { target?: { value?: string } }) => {
          const next = e?.target?.value;
          if (next) onChange(new Date(next + 'T00:00:00'));
        },
        style: { ...webInputStyle, minHeight: height },
      })}
    </View>
  );
}

const webInputStyle: CSSProperties = {
  width: '100%',
  minWidth: 0,
  padding: `0 ${spacing.sm}px`,
  borderRadius: radius.control,
  border: `1px solid ${colors.inputLine}`,
  fontSize: typography.input.fontSize,
  fontFamily: fonts.sans,
  fontVariantNumeric: 'tabular-nums',
  background: colors.surface,
  color: colors.ink,
  boxSizing: 'border-box',
};

const styles = StyleSheet.create({
  wrap: { flex: 1, minWidth: 0 },
});
