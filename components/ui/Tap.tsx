import { Platform, Pressable, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';

type Props = Omit<PressableProps, 'style'> & {
  label?: string;
  /** 切り替えボタンの選択状態。切り替えでないボタンでは渡さない */
  selected?: boolean;
  /** 開閉するボタンの開閉状態 */
  expanded?: boolean;
  style?: StyleProp<ViewStyle>;
};

/** 押せる部分。選択や開閉の状態を、読み上げソフトにも伝える */
export function Tap({ label, selected, expanded, style, disabled, ...props }: Props) {
  const state =
    selected === undefined
      ? null
      : Platform.OS === 'web'
        ? { 'aria-pressed': selected }
        : { 'aria-selected': selected };
  return (
    <Pressable
      role="button"
      aria-label={label}
      aria-expanded={expanded}
      aria-disabled={disabled ?? undefined}
      disabled={disabled}
      {...state}
      style={({ pressed }) => [style, pressed && { opacity: 0.7 }]}
      {...props}
    />
  );
}
