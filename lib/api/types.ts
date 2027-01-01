import type { CategoryJoin } from '@/lib/api/normalize';

export type EntryType = 'income' | 'expense';

export type EntryRow = {
  id: string;
  type: EntryType;
  amount: number;
  happened_on: string;
  note?: string | null;
  category_id: string | null;
  created_at?: string;
  /** 「毎月くり返す」でまとめて作った記録の印。1件だけの記録は null */
  repeat_id?: string | null;
  categories?: CategoryJoin | null;
};

export type RepeatRow = { id: string; happened_on: string };

export type CategoryAmountRow = {
  category_id: string | null;
  amount: number;
};

/** Supabase row before join normalization (categories may be an array). */
export type RawEntryRow = Omit<EntryRow, 'categories'> & {
  categories?: CategoryJoin | CategoryJoin[] | null;
};
