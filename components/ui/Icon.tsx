import Svg, { Path } from 'react-native-svg';
import { colors } from '@/constants/theme';

const PATHS = {
  home: 'M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1zM9 21v-7h6v7',
  list: 'M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01',
  grid: 'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z',
  search: 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14M21 21l-5-5',
  plus: 'M12 5v14M5 12h14',
  close: 'M6 6l12 12M18 6L6 18',
  help: 'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.7.4-1 .9-1 1.7M12 17h.01',
  chevronLeft: 'M15 5l-7 7 7 7',
  chevronRight: 'M9 5l7 7-7 7',
  chevronDown: 'M5 9l7 7 7-7',
  chevronUp: 'M5 15l7-7 7 7',
  arrowUp: 'M12 20V4M6 10l6-6 6 6',
  arrowDown: 'M12 4v16M6 14l6 6 6-6',
  menu: 'M4 8h16M4 16h16',
  refresh: 'M21 12a9 9 0 1 1-2.6-6.4L21 8M21 3v5h-5',
  trash: 'M4 7h16M9 7V4h6v3M6 7l1 14h10l1-14',
  logout: 'M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9',
  calendar: 'M4 5h16v16H4zM4 10h16M8 3v4M16 3v4',
  building: 'M3 21h18M5 21V5a2 2 0 0 1 2-2h6a2 2 0 0 1 2 2v16M15 9h2a2 2 0 0 1 2 2v10M9 7h2M9 11h2M9 15h2',
  cart: 'M2 3h3l2.6 12.4a2 2 0 0 0 2 1.6h7.9a2 2 0 0 0 2-1.6L21 7H6M10 21a1 1 0 1 1-2 0 1 1 0 0 1 2 0M19 21a1 1 0 1 1-2 0 1 1 0 0 1 2 0',
  gift: 'M3 8h18v4H3zM12 8v13M5 12v9h14v-9M12 8C10.5 4 7 3 6.5 5.5 6.2 7.5 9 8 12 8M12 8c1.5-4 5-5 5.5-2.5C17.8 7.5 15 8 12 8',
  trend: 'M3 17l6-6 4 4 8-8M15 7h6v6',
  wallet: 'M19 8V5a1 1 0 0 0-1-1H5a2 2 0 0 0 0 4h15a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H5a2 2 0 0 1-2-2V6M17 14h.01',
  bank: 'M3 10l9-6 9 6zM5 10v8M10 10v8M14 10v8M19 10v8M3 21h18',
} as const;

export type IconName = keyof typeof PATHS;

type Props = {
  name: IconName;
  size?: number;
  color?: string;
  /** 表示したときの線の太さ（px） */
  strokeWidth?: number;
};

/** 飾りのアイコン。意味は、隣の文字か押す部分の accessibilityLabel で伝える */
export function Icon({ name, size = 20, color = colors.ink, strokeWidth = 1.5 }: Props) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden style={[{ flexShrink: 0 }]}>
      <Path
        d={PATHS[name]}
        stroke={color}
        strokeWidth={(strokeWidth * 24) / size}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}
