import { StyleSheet, Text, type TextProps } from 'react-native';
import { colors, numeric, typography } from '@/constants/theme';

type Props = TextProps & {
  variant?: Exclude<keyof typeof typography, 'input' | 'button' | 'buttonLarge'>;
  color?: keyof typeof colors;
  strong?: boolean;
  /** 見出しの階層。読み上げソフトに見出しとして伝える */
  heading?: 1 | 2 | 3;
};

export function AppText({ variant = 'bodySm', color = 'ink', strong, heading, style, ...props }: Props) {
  return (
    <Text
      {...(heading ? { role: 'heading' as const, 'aria-level': heading } : null)}
      style={[numeric, typography[variant], { color: colors[color] }, strong && styles.strong, style]}
      {...props}
    />
  );
}

const styles = StyleSheet.create({ strong: { fontWeight: '600' } });
