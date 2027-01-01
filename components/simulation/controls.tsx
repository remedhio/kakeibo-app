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
  /** 数字の前に付ける記号 */
  prefix?: string;
  /** 数字の後に付ける単位 */
  unit?: string;
  /** 整数部分と、小数点から後ろの桁数 */
  digits: number;
  decimals?: number;
  /** マイナスも受け付ける */
  signed?: boolean;
  /** 範囲の外の数字は、赤い枠で知らせて使わない */
  range?: { min: number; max: number };
};

export function NumberRow({
  label,
  note,
  value,
  onChange,
  prefix,
  unit,
  digits,
  decimals = 0,
  signed,
  range,
}: NumberRowProps) {
  // 入力中は打ったままの文字を出す。途中で桁区切りを付け直すと、カーソルがずれ、日本語入力も途切れる
  const [draft, setDraft] = useState<string | null>(null);
  const [invalid, setInvalid] = useState(false);

  const change = (text: string) => {
    const next = parseNumberInput(text, { digits, decimals, signed });
    const tooLong = text.normalize('NFKC').split('.')[0].replace(/[^0-9]/g, '').length > digits;
    setDraft(tooLong ? next : text);
    const number = next === '' || next === '-' ? null : Number(next);
    const outside = number !== null && !!range && (number < range.min || number > range.max);
    setInvalid(outside);
    if (!outside) onChange(number);
  };

  return (
    <ConditionRow label={label} note={range ? `${range.min}〜${range.max}${unit}` : note}>
      <View style={[styles.field, invalid && { borderColor: colors.danger }]}>
        {prefix ? <AppText style={styles.fieldText}>{prefix}</AppText> : null}
        <TextInput
          aria-label={unit ? `${label}（${unit}）` : label}
          aria-invalid={invalid}
          inputMode={decimals ? 'decimal' : 'numeric'}
          placeholder="未入力"
          placeholderTextColor={colors.muted}
          value={draft ?? value?.toLocaleString('ja-JP', { maximumFractionDigits: decimals }) ?? ''}
          onBlur={() => {
            setDraft(null);
            setInvalid(false);
          }}
          onChangeText={change}
          style={[styles.fieldText, styles.input]}
        />
        {unit ? (
          <AppText variant="caption" color="body">
            {unit}
          </AppText>
        ) : null}
      </View>
    </ConditionRow>
  );
}

const MAX_YEN_DIGITS = 10;

export const YenRow = (props: Pick<NumberRowProps, 'label' | 'note' | 'value' | 'onChange' | 'signed'>) => (
  <NumberRow {...props} prefix="¥" digits={MAX_YEN_DIGITS} />
);

type TextRowProps = {
  label: string;
  value: string;
  placeholder: string;
  maxLength: number;
  onChange: (value: string) => void;
};

/** 名前などの文字を入れる行 */
export function TextRow({ label, value, placeholder, maxLength, onChange }: TextRowProps) {
  return (
    <View style={styles.pick}>
      <AppText variant="body" style={{ marginBottom: 6 }}>
        {label}
      </AppText>
      <View style={[styles.field, { width: '100%' }]}>
        <TextInput
          aria-label={label}
          placeholder={placeholder}
          placeholderTextColor={colors.muted}
          maxLength={maxLength}
          value={value}
          onChangeText={onChange}
          style={[styles.fieldText, styles.input, { textAlign: 'left' }]}
        />
      </View>
    </View>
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
  /** ボタンの読み上げ方 */
  verbs?: [down: string, up: string];
  onChange: (value: number) => void;
};

export function StepperRow({
  label,
  note,
  value,
  step,
  min,
  max,
  unit,
  verbs = ['下げる', '上げる'],
  onChange,
}: StepperRowProps) {
  const button = (sign: 1 | -1) => {
    const disabled = sign < 0 ? value <= min : value >= max;
    return (
      <Tap
        label={`${label}を${sign < 0 ? verbs[0] : verbs[1]}`}
        disabled={disabled}
        // 0.1 ずつ足すと誤差がたまるので、丸める
        onPress={() => onChange(Math.min(max, Math.max(min, Math.round((value + sign * step) * 10) / 10)))}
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
  /** 2つずつ折り返す */
  twoColumns?: boolean;
};

/** 横に並べて1つだけ選ぶボタン */
export function Segments<T extends string | number>({ label, options, value, onChange, framed, twoColumns }: SegmentsProps<T>) {
  return (
    <View role="group" aria-label={label} style={[styles.segments, framed && styles.segmentsFramed, twoColumns && { flexWrap: 'wrap' }]}>
      {options.map((option) => (
        <Tap
          key={option.value}
          label={option.label}
          selected={option.value === value}
          onPress={() => onChange(option.value)}
          style={[styles.segment, twoColumns && { flexBasis: '45%' }, option.value === value && { backgroundColor: colors.selected }]}>
          <AppText variant="label" numberOfLines={1}>
            {option.label}
          </AppText>
        </Tap>
      ))}
    </View>
  );
}

/** 条件の中で、横に並べて選ぶ行 */
export function PickRow<T extends string | number>({ note, ...props }: SegmentsProps<T> & { note?: string }) {
  return (
    <View style={styles.pick}>
      <AppText variant="body" style={{ marginBottom: 6 }}>
        {props.label}
      </AppText>
      <Segments {...props} framed />
      {note ? (
        <AppText variant="caption" color="body" style={{ marginTop: 4 }}>
          {note}
        </AppText>
      ) : null}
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
  pick: { paddingVertical: spacing.sm, borderTopWidth: 1, borderTopColor: colors.line },
  rowText: { flex: 1, minWidth: 0 },
  field: {
    width: 146,
    flexShrink: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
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
  stepper: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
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
  stepValue: { minWidth: 52, textAlign: 'center', fontSize: 16 },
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
