// 試算の画面の、入力と表示

type NumberInputOptions = {
  /** 整数部分の桁数 */
  digits: number;
  /** 小数点から後ろの桁数。なければ捨てる */
  decimals?: number;
  signed?: boolean;
};

/** 入力された文字から数字を取り出す。全角も受け付ける */
export function parseNumberInput(text: string, { digits, decimals = 0, signed }: NumberInputOptions): string {
  const [whole, fraction = ''] = text.normalize('NFKC').trim().split('.');
  const only = (part: string) => part.replace(/[^0-9]/g, '');
  const integer = only(whole).replace(/^0+(?=\d)/, '').slice(0, digits);
  const rest = only(fraction).slice(0, decimals);
  const number = rest ? `${integer || '0'}.${rest}` : integer;
  return signed && /^¥?\s*[-−‐–—ー]/.test(whole) ? `-${number}` : number;
}

/** 万円に丸めた額。1,573 のように、単位は付けない */
export const formatMan = (yen: number) => formatCount(yen / 10000);

/** 整数に丸める。-0 は 0 にする */
export const formatCount = (value: number) => (Math.round(value) || 0).toLocaleString('ja-JP');

export const formatYears = (months: number) => (months % 12 ? `${months}か月後` : `${months / 12}年後`);

export type ChartTick = { value: number; label: string };

/** 0を基準に、上下それぞれ多くても4段の目盛り。金額の単位は円 */
export function chartTicks(top: number, bottom = 0): ChartTick[] {
  const zero = { value: 0, label: '0' };
  const span = Math.max(top, -bottom);
  // 1万円に満たない目盛りになるので、0だけにする
  if (!(span >= 40000)) return [zero];
  const unit = 10 ** Math.floor(Math.log10(span / 2));
  const step = [1, 2, 2.5, 5, 10].map((n) => n * unit).find((n) => n * 4 >= span) ?? 10 * unit;
  return [-4, -3, -2, -1, 0, 1, 2, 3, 4]
    .map((n) => n * step)
    .filter((value) => value <= top * 1.001 && value >= bottom * 1.001)
    .map((value) => (value ? { value, label: tickLabel(value) } : zero));
}

/** 軸の幅に収まるよう、大きい額は億や兆にする */
function tickLabel(yen: number): string {
  const size = Math.abs(yen);
  const [unit, name] = size >= 1e12 ? [1e12, '兆'] : size >= 1e8 ? [1e8, '億'] : [1e4, '万'];
  return `${yen < 0 ? '−' : ''}${(size / unit).toLocaleString('ja-JP')}${name}`;
}
