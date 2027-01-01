import { useState, type ReactNode } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';
import { AppText, Tap } from '@/components/ui';
import { colors, fonts, layout, radius, spacing, typography } from '@/constants/theme';
import { formatCount, parseNumberInput } from '@/lib/simulation/display';

/** 条件の1行。左に名前と説明、右に入力欄を置く */
export function ConditionRow({ label, note, children }: { label: string; note?: string; children: ReactNode }) {
  return (
    <View style={styles.row}>
      <View style={styles.rowText}>
        <AppText variant="body">{label}</AppText>
        {note ? (
          <AppText variant="caption" color="body">
            {note}
          </AppText>
        ) : null}
      </View>
      {children}
    </View>
  );
}

type NumberRowProps = {
  label: string;
  note?: string;
  /** null は空欄 */
  value: number | null;
  /** 空にしたときは null */
  onChange: (value: number | null) => void;
  /** マイナスも受け付ける */
  signed?: boolean;
};

const MAX_YEN_DIGITS = 10;

export function YenRow({ label, note, value, onChange, signed }: NumberRowProps) {
  // 入力中は打ったままの文字を出す。途中で桁区切りを付け直すと、カーソルがずれ、日本語入力も途切れる
  const [draft, setDraft] = useState<string | null>(null);
  return (
    <ConditionRow label={label} note={note}>
      <View style={styles.field}>
        <AppText style={styles.fieldText}>¥</AppText>
        <TextInput
          aria-label={label}
          inputMode="numeric"
          placeholder="未入力"
          placeholderTextColor={colors.muted}
          value={draft ?? (value === null ? '' : formatCount(value))}
          onBlur={() => setDraft(null)}
          onChangeText={(text) => {
            const next = parseNumberInput(text, { digits: MAX_YEN_DIGITS, signed });
            setDraft(text.replace(/[^0-9０-９]/g, '').length > MAX_YEN_DIGITS ? next : text);
            onChange(next === '' || next === '-' ? null : Number(next));
          }}
          style={[styles.fieldText, styles.input]}
        />
      </View>
    </ConditionRow>
  );
}

type StepperRowProps = {
  label: string;
  note?: string;
  value: number;
  step: number;
  min: number;
  max: number;
  unit: string;
  onChange: (value: number) => void;
};

export function StepperRow({ label, note, value, step, min, max, unit, onChange }: StepperRowProps) {
  const button = (sign: 1 | -1) => {
    const disabled = sign < 0 ? value <= min : value >= max;
    return (
      <Tap
        label={`${label}を${sign < 0 ? '下げる' : '上げる'}`}
        disabled={disabled}
        onPress={() => onChange(Math.min(max, Math.max(min, value + sign * step)))}
        style={[styles.stepButton, disabled && { opacity: 0.4 }]}>
        <AppText style={styles.stepSign}>{sign < 0 ? '−' : '＋'}</AppText>
      </Tap>
    );
  };
  return (
    <ConditionRow label={label} note={note}>
      <View style={styles.stepper}>
        {button(-1)}
        <AppText aria-live="polite" strong style={styles.stepValue}>
          {value}
          {unit}
        </AppText>
        {button(1)}
      </View>
    </ConditionRow>
  );
}

type SegmentsProps<T> = {
  /** 何を選ぶボタンの並びか。読み上げ用 */
  label: string;
  options: readonly { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
  /** 枠で囲む */
  framed?: boolean;
};

/** 横に並べて1つだけ選ぶボタン */
export function Segments<T extends string | number>({ label, options, value, onChange, framed }: SegmentsProps<T>) {
  return (
    <View role="group" aria-label={label} style={[styles.segments, framed && styles.segmentsFramed]}>
      {options.map((option) => (
        <Tap
          key={option.value}
          label={option.label}
          selected={option.value === value}
          onPress={() => onChange(option.value)}
          style={[styles.segment, option.value === value && { backgroundColor: colors.selected }]}>
          <AppText variant="label" numberOfLines={1}>
            {option.label}
          </AppText>
        </Tap>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    minHeight: 60,
    paddingVertical: 6,
    borderTopWidth: 1,
    borderTopColor: colors.line,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  rowText: { flex: 1, minWidth: 0 },
  field: {
    width: 146,
    flexShrink: 0,
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.inputLine,
    borderRadius: radius.control,
    paddingHorizontal: 10,
    backgroundColor: colors.surface,
  },
  fieldText: { fontSize: typography.input.fontSize, fontWeight: '500' },
  input: {
    flex: 1,
    minWidth: 0,
    height: 42,
    padding: 0,
    textAlign: 'right',
    fontFamily: fonts.sans,
    fontVariant: ['tabular-nums'],
    color: colors.ink,
  },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  stepButton: {
    width: layout.touchTarget,
    height: layout.touchTarget,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.control,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepSign: { fontSize: 20, lineHeight: 26, fontWeight: '500' },
  stepValue: { minWidth: 44, textAlign: 'center', fontSize: 16 },
  segments: { flexDirection: 'row', gap: spacing.xxs },
  segmentsFramed: {
    padding: 4,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.inner,
    backgroundColor: colors.surface,
  },
  segment: {
    flex: 1,
    minWidth: 0,
    height: layout.touchTarget,
    borderRadius: radius.segment,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
