import type { PlanApi, PlanRow } from '@/lib/simulation/planSync';
import { supabase } from '@/lib/supabaseClient';

const COLUMNS = 'data, revision, updated_at';
/** もう行があるときの、PostgreSQL のコード */
const UNIQUE_VIOLATION = '23505';

type Row = { data: unknown; revision: number; updated_at: string };

const toPlanRow = (row: Row | null): PlanRow | null =>
  row && { data: row.data, revision: row.revision, updatedAt: row.updated_at };

/** 本人の試算の条件。1人につき1行 */
export function simulationPlanApi(userId: string): PlanApi {
  return {
    async load() {
      const { data, error } = await supabase
        .from('simulation_plans')
        .select(COLUMNS)
        .eq('user_id', userId)
        .maybeSingle<Row>();
      if (error) throw error;
      return toPlanRow(data);
    },

    async create(plan) {
      const { data, error } = await supabase
        .from('simulation_plans')
        .insert({ user_id: userId, data: plan })
        .select(COLUMNS)
        .single<Row>();
      if (error?.code === UNIQUE_VIOLATION) return null;
      if (error) throw error;
      return toPlanRow(data);
    },

    async update(plan, base) {
      const { data, error } = await supabase
        .from('simulation_plans')
        .update({ data: plan })
        .eq('user_id', userId)
        .eq('revision', base.revision)
        // 消して作り直した行は revision が1に戻るので、時刻も見る
        .eq('updated_at', base.updatedAt)
        .select(COLUMNS)
        .maybeSingle<Row>();
      if (error) throw error;
      return toPlanRow(data);
    },

    async remove() {
      const { error } = await supabase.from('simulation_plans').delete().eq('user_id', userId);
      if (error) throw error;
    },
  };
}
