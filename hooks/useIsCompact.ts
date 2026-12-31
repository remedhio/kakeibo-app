import { useWindowDimensions } from 'react-native';
import { layout } from '@/constants/theme';

export function useIsCompact(breakpoint = layout.compactBreakpoint) {
  return useWindowDimensions().width < breakpoint;
}

/** PC版（左メニュー）の幅か */
export function useIsWide() {
  return !useIsCompact(layout.wideBreakpoint);
}
