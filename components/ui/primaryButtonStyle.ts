import { Platform, type ViewStyle } from 'react-native';
import { colors, radius } from '@/constants/theme';

const gradient = `linear-gradient(${colors.primaryButtonTop}, ${colors.primaryButtonBottom})`;

/** 主ボタンの面。目立つ主ボタンは1画面に1つにする */
export const primaryButtonStyle: ViewStyle = {
  // グラデーションが使えない環境では、この単色で出る
  backgroundColor: colors.primaryButtonBottom,
  ...(Platform.select<object>({
    web: { backgroundImage: gradient },
    default: { experimental_backgroundImage: gradient },
  }) as ViewStyle),
  borderWidth: 1,
  borderColor: colors.primaryButtonBorder,
  borderRadius: radius.control,
  boxShadow: `inset 0 3px 3px ${colors.primaryButtonHighlight}`,
};
