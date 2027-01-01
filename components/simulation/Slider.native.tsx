import { View } from 'react-native';
import { Button } from '@/components/ui';
import { spacing } from '@/constants/theme';
import type { SliderProps } from './Slider.web';

export type { SliderProps };

/** アプリ版には標準のつまみがないので、ボタンで増減する */
export function Slider({ label, value, min, max, step, onChange }: SliderProps) {
  const move = (delta: number) => onChange(Math.min(max, Math.max(min, value + delta)));
  return (
    <View aria-label={label} style={{ flexDirection: 'row', gap: spacing.xs, marginTop: spacing.xs }}>
      <Button title="減らす" variant="secondary" disabled={value <= min} onPress={() => move(-step)} style={{ flex: 1 }} />
      <Button title="増やす" variant="secondary" disabled={value >= max} onPress={() => move(step)} style={{ flex: 1 }} />
    </View>
  );
}
