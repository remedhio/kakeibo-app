// 保存した条件を読むときの検査。形の合わない値は、その項目だけ初期値に戻す

export type Field<T> = { initial: T; read: (value: unknown) => T };

/** @param initial null は空欄 */
export function numberField<T extends number | null>(initial: T, min: number, max: number): Field<number | T> {
  return {
    initial,
    read: (value) =>
      typeof value === 'number' && Number.isFinite(value) ? Math.min(max, Math.max(min, value)) : initial,
  };
}

/** 年齢や年数など、整数だけの数 */
export function integerField<T extends number | null>(initial: T, min: number, max: number): Field<number | T> {
  const { read } = numberField(initial, min, max);
  return {
    initial,
    read: (value) => {
      const number = read(value);
      return number === null ? number : Math.round(number);
    },
  };
}

export function choiceField<const T extends string | number | boolean>(initial: T, options: readonly T[]): Field<T> {
  return { initial, read: (value) => options.find((option) => option === value) ?? initial };
}

/** 短い文字。空なら null */
export function textField(maxLength: number): Field<string | null> {
  return {
    initial: null,
    read: (value) => (typeof value === 'string' && value ? value.slice(0, maxLength) : null),
  };
}

/** 同じ形のものの並び。形の合わないものは除く。最初は空 */
export function listField<T>(readItem: (value: unknown) => T | null, maxLength: number): Field<T[]> {
  return {
    initial: [],
    read: (value) =>
      Array.isArray(value)
        ? value.flatMap((item) => readItem(item) ?? []).slice(0, maxLength)
        : [],
  };
}

export type Fields = Record<string, Field<unknown>>;
export type ValuesOf<F extends Fields> = { [K in keyof F]: F[K] extends Field<infer T> ? T : never };

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

export function readFields<F extends Fields>(fields: F, value: unknown): ValuesOf<F> {
  const source = isRecord(value) ? value : {};
  return Object.fromEntries(
    Object.entries(fields).map(([key, field]) => [key, field.read(source[key])]),
  ) as ValuesOf<F>;
}

export { isRecord };
