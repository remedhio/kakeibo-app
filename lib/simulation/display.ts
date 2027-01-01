// 試算の画面の、入力と表示

/** 入力された文字から数字を取り出す。全角も受け付け、小数点から後ろは捨てる */
export function parseNumberInput(text: string, options: { digits: number; signed?: boolean }): string {
  const plain = text.normalize('NFKC').trim().split('.')[0];
  const digits = plain.replace(/[^0-9]/g, '').replace(/^0+(?=\d)/, '').slice(0, options.digits);
  return options.signed && /^¥?\s*[-−‐–—ー]/.test(plain) ? `-${digits}` : digits;
}

/** 万円に丸めた額。1,573 のように、単位は付けない */
export const formatMan = (yen: number) => formatCount(yen / 10000);

/** 整数に丸める。-0 は 0 にする */
export const formatCount = (value: number) => (Math.round(value) || 0).toLocaleString('ja-JP');

export const formatYears = (months: number) => (months % 12 ? `${months}か月後` : `${months / 12}年後`);

export type ChartTick = { value: number; label: string };

/** 0から始まる、多くても4段の目盛り。金額の単位は円 */
export function chartTicks(top: number): ChartTick[] {
  const ticks = [{ value: 0, label: '0' }];
  // 1万円に満たない目盛りになるので、0だけにする
  if (!(top >= 40000)) return ticks;
  const unit = 10 ** Math.floor(Math.log10(top / 2));
  const step = [1, 2, 2.5, 5, 10].map((n) => n * unit).find((n) => n * 4 >= top) ?? 10 * unit;
  for (let value = step; value <= top * 1.001; value += step) ticks.push({ value, label: tickLabel(value) });
  return ticks;
}

/** 軸の幅に収まるよう、大きい額は億や兆にする */
function tickLabel(yen: number): string {
  const [size, unit] = yen >= 1e12 ? [1e12, '兆'] : yen >= 1e8 ? [1e8, '億'] : [1e4, '万'];
  return `${(yen / size).toLocaleString('ja-JP')}${unit}`;
}
