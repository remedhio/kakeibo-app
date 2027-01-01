import type { FinishedRepeat } from '@/lib/repeatEnd';
import { supabase } from '@/lib/supabaseClient';

/** 本人が「終える」を選んだくり返し */
export async function fetchFinishedRepeats(userId: string): Promise<FinishedRepeat[]> {
  const { data, error } = await supabase.from('finished_repeats').select('repeat_id, last_on').eq('user_id', userId);
  if (error) throw error;
  return data;
}

export async function finishRepeat(userId: string, repeat: FinishedRepeat): Promise<void> {
  const { error } = await supabase
    .from('finished_repeats')
    .upsert({ user_id: userId, ...repeat }, { onConflict: 'user_id,repeat_id' });
  if (error) throw error;
}

/** 「終える」を取り消して、またお知らせに出す */
export async function unfinishRepeat(userId: string, repeatId: string): Promise<void> {
  const { error } = await supabase.from('finished_repeats').delete().eq('user_id', userId).eq('repeat_id', repeatId);
  if (error) throw error;
}
