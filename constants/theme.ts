import type { FontVariant } from 'react-native';

export const fonts = {
  sans: 'Geist, "Noto Sans JP", "Hiragino Sans", system-ui, sans-serif',
  /** PC版の小さな操作部品 */
  control: 'Inter, "Noto Sans JP", "Hiragino Sans", system-ui, sans-serif',
};

/**
 * 値は役割ごとに分けて書く。同じ色・似た色でも、ほかの役割の値を参照しない。
 * 主ボタン・変動費・高額の日・グラフで選択中の月は、どれもオレンジ系だが別々に変えられる。
 */
export const colors = {
  // 背景と面
  canvas: '#ffffff',
  surface: '#ffffff',
  group: '#f9f9fb',
  selected: '#f1f3f7',
  tabActive: '#f5f5f7',
  overlay: 'rgba(17, 17, 17, 0.45)',
  menuLeft: '#fbf9f7',
  menuRight: '#f8f7fc',
  menuActive: '#edebec',

  // 線
  line: '#e5e7eb',
  controlLine: '#d2d5da',
  inputLine: '#8a8f99',
  emptyDayLine: '#f1f2f4',
  /** 同じ日の記録を区切る、薄い線 */
  rowLine: '#f1f2f4',
  focus: '#194afb',

  // 文字
  ink: '#111111',
  body: '#5e5e60',
  muted: '#6b7280',
  onInk: '#ffffff',

  // 主ボタン
  primaryButtonTop: '#d14300',
  primaryButtonBottom: '#bd3a00',
  primaryButtonBorder: '#a83400',
  primaryButtonHighlight: 'rgba(255, 255, 255, 0.14)',
  primaryButtonText: '#ffffff',

  // アプリの印
  brandMarkTop: '#d14300',
  brandMarkBottom: '#bd3a00',

  // 意味
  income: '#187a33',
  expense: '#111111',
  expenseIcon: '#ea580c',
  success: '#187a33',
  danger: '#c4262e',

  // カレンダーで支出1万円以上の日
  highSpendDay: '#ffe6d5',

  // 推移グラフの棒
  chartMonth: '#c4c7cd',
  chartSelectedMonth: '#ea580c',
  chartBaseline: '#8a8f99',

  // 将来の見通しのグラフ
  futureCutback: '#c2410c',
  futureInvestment: '#d99a00',
  futureCash: '#15803d',
  futureRange: '#f3dfac',
  futureMiddle: '#9a6b00',
  futurePaidIn: '#6b7280',
  futureHand: '#2563eb',
  futureShortage: '#c4262e',
  futureEvent: '#9aa0aa',
  // 手取りの内訳
  taxNet: '#15803d',
  taxSocial: '#2563eb',
  taxIncome: '#d99a00',
  taxResident: '#c2410c',
};

/** 親カテゴリの色。隣り合っても見分けられることを確認済みなので、変えるときは再確認する */
export const categoryColors: Record<string, string> = {
  固定費: '#2563eb',
  変動費: '#ea580c',
  特別費: '#a21caf',
  投資: '#b7860b',
  給料: '#15803d',
  貯金: '#15803d',
  未分類: '#6b7280',
};

/** 内訳の帯で、カテゴリの色に重ねる文字 */
export const categoryBarTextColors: Record<string, string> = {
  固定費: '#ffffff',
  変動費: '#111111',
  特別費: '#ffffff',
  投資: '#111111',
  未分類: '#ffffff',
};

export const spacing = {
  xxs: 4,
  xs: 8,
  sm: 12,
  base: 16,
  lg: 24,
  xl: 32,
};

export const radius = {
  segment: 6,
  control: 8,
  inner: 10,
  group: 12,
  card: 16,
};

export const typography = {
  figure: { fontSize: 38, fontWeight: '600' as const, lineHeight: 44, letterSpacing: -1.2 },
  subFigure: { fontSize: 24, fontWeight: '600' as const, lineHeight: 30, letterSpacing: -0.5 },
  title: { fontSize: 18, fontWeight: '600' as const, lineHeight: 27 },
  section: { fontSize: 17, fontWeight: '500' as const, lineHeight: 25 },
  item: { fontSize: 15, fontWeight: '600' as const, lineHeight: 22 },
  body: { fontSize: 15, fontWeight: '400' as const, lineHeight: 22 },
  bodySm: { fontSize: 14, fontWeight: '400' as const, lineHeight: 21 },
  label: { fontSize: 14, fontWeight: '500' as const, lineHeight: 21 },
  caption: { fontSize: 12, fontWeight: '400' as const, lineHeight: 18 },
  /** 16px未満にすると、iOS Safari が入力時に画面を拡大する */
  input: { fontSize: 16 },
  button: { fontSize: 14, fontWeight: '500' as const },
  buttonLarge: { fontSize: 15, fontWeight: '500' as const },
};

/** 金額や日付。桁の幅をそろえる */
export const numeric = {
  fontFamily: fonts.sans,
  fontVariant: ['tabular-nums'] as FontVariant[],
};

export const layout = {
  maxWidth: 720,
  contentPadding: 16,
  contentPaddingWide: 24,
  compactBreakpoint: 640,
  /** この幅からPC版（左メニュー）にする */
  wideBreakpoint: 900,
  /** この幅から、収支の表の横に編集欄を並べる */
  editPanelBreakpoint: 1100,
  menuWidth: 228,
  touchTarget: 44,
  primaryButtonHeight: 48,
  /** PC版の見出しに並ぶ操作部品 */
  smallControl: 36,
  /** PC版の編集欄の入力と、ボタン */
  panelControl: 40,
};
