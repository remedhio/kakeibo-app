import { createElement, type CSSProperties } from 'react';
import { colors, layout } from '@/constants/theme';

export type SliderProps = {
  /** 読み上げ用の名前 */
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  /** 値の読み上げ方。「5,000円」など */
  valueText: string;
  onChange: (value: number) => void;
};

export function Slider({ label, value, min, max, step, valueText, onChange }: SliderProps) {
  return createElement('input', {
    type: 'range',
    'aria-label': label,
    'aria-valuetext': valueText,
    value,
    min,
    max,
    step,
    onChange: (e: { target: { value: string } }) => onChange(Number(e.target.value)),
    style: sliderStyle,
  });
}

const sliderStyle: CSSProperties = {
  display: 'block',
  width: '100%',
  height: layout.touchTarget,
  margin: 0,
  accentColor: colors.ink,
};
