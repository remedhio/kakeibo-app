-- 「将来の見通し」の試算の条件を、本人のスマホとPCで共有するために保存する。1人につき1行。
--
-- 今ある表と記録は変更しない。何度実行しても同じ結果になる。
-- 新しいアプリを出す前に実行する。実行したあとも、古いアプリはそのまま動く。

begin;

create table if not exists public.simulation_plans (
  user_id uuid primary key references auth.users (id) on delete cascade,
  -- 入力した条件だけを入れる。試算の結果は入れない
  data jsonb not null,
  -- 保存のたびに1増える。古い内容での上書きを防ぐ
  revision integer not null default 1,
  updated_at timestamptz not null default now(),
  constraint simulation_plans_data_is_object check (jsonb_typeof(data) = 'object'),
  constraint simulation_plans_data_size check (octet_length(data::text) <= 65536)
);

-- revision と updated_at は、アプリから送られた値を使わずにここで決める
create or replace function public.set_simulation_plan_revision()
returns trigger
language plpgsql
security invoker
set search_path = public
as $$
begin
  new.revision := case when tg_op = 'UPDATE' then old.revision + 1 else 1 end;
  new.updated_at := clock_timestamp();
  return new;
end;
$$;

revoke all on function public.set_simulation_plan_revision() from public, anon, authenticated;

drop trigger if exists simulation_plans_set_revision on public.simulation_plans;
create trigger simulation_plans_set_revision
  before insert or update on public.simulation_plans
  for each row execute function public.set_simulation_plan_revision();

alter table public.simulation_plans enable row level security;

drop policy if exists simulation_plans_select_own on public.simulation_plans;
create policy simulation_plans_select_own
  on public.simulation_plans for select
  using (auth.uid() = user_id);

drop policy if exists simulation_plans_insert_own on public.simulation_plans;
create policy simulation_plans_insert_own
  on public.simulation_plans for insert
  with check (auth.uid() = user_id);

drop policy if exists simulation_plans_update_own on public.simulation_plans;
create policy simulation_plans_update_own
  on public.simulation_plans for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists simulation_plans_delete_own on public.simulation_plans;
create policy simulation_plans_delete_own
  on public.simulation_plans for delete
  using (auth.uid() = user_id);

revoke all on table public.simulation_plans from anon;
revoke all on table public.simulation_plans from authenticated;
grant select, insert, update, delete on table public.simulation_plans to authenticated;

commit;

-- API に、表の追加を知らせる
notify pgrst, 'reload schema';
