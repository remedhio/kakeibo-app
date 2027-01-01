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
