import { Platform, type ViewStyle } from 'react-native';
import { colors, radius } from '@/constants/theme';

/** グラデーションが使えない環境では、to の単色で出る */
export function gradientStyle(from: string, to: string, angle = 180): ViewStyle {
  const image = `linear-gradient(${angle}deg, ${from}, ${to})`;
  return {
    backgroundColor: to,
    ...(Platform.select<object>({
      web: { backgroundImage: image },
      default: { experimental_backgroundImage: image },
    }) as ViewStyle),
  };
}

/** 主ボタンの面。目立つ主ボタンは1画面に1つにする */
export const primaryButtonStyle: ViewStyle = {
  ...gradientStyle(colors.primaryButtonTop, colors.primaryButtonBottom),
  borderWidth: 1,
  borderColor: colors.primaryButtonBorder,
  borderRadius: radius.control,
  boxShadow: `inset 0 3px 3px ${colors.primaryButtonHighlight}`,
};
