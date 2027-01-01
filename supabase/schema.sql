-- kakeibo-app bootstrap schema
--
-- Source: reverse-engineered from app queries (lib/categories.ts, app/(tabs)/*),
-- supabase/migrations/20260828150000_harden_grants_and_member_insert.sql,
-- and recovered fragments (add_category_hierarchy.sql, add_category_order.sql in git history).
-- Supabase MCP export was unavailable; compare against your production DB if you have one.
--
-- New project: run this file only. It already includes everything in supabase/migrations/.
-- Existing database: do not run this file; run the pending migrations in order (SETUP.md 3-3).
--
-- Household sharing tables exist for future use; the app currently uses only rows
-- where household_id IS NULL (personal mode).

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------

create table if not exists public.households (
  id uuid primary key default gen_random_uuid(),
  name text not null default '',
  created_at timestamptz not null default now()
);

create table if not exists public.household_members (
  household_id uuid not null references public.households (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  role text not null default 'member' check (role in ('owner', 'member')),
  created_at timestamptz not null default now(),
  primary key (household_id, user_id)
);

create table if not exists public.categories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  household_id uuid references public.households (id) on delete cascade,
  name text not null,
  type text not null check (type in ('income', 'expense')),
  parent_id uuid references public.categories (id) on delete cascade,
  "order" integer default 0,
  created_at timestamptz not null default now()
);

create table if not exists public.entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  household_id uuid references public.households (id) on delete cascade,
  category_id uuid references public.categories (id) on delete set null,
  type text not null check (type in ('income', 'expense')),
  amount numeric(14, 2) not null check (amount > 0),
  happened_on date not null,
  note text,
  -- 「毎月くり返す」でまとめて作った記録の印。1件だけの記録は null
  repeat_id uuid,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- View (read-only monthly aggregates; not yet used by the app UI)
-- ---------------------------------------------------------------------------

create or replace view public.v_monthly_totals
with (security_invoker = true)
as
select
  e.user_id,
  e.household_id,
  date_trunc('month', e.happened_on::timestamp)::date as month_start,
  e.type,
  coalesce(sum(e.amount), 0)::numeric(14, 2) as total_amount,
  count(*)::bigint as entry_count
from public.entries e
group by
  e.user_id,
  e.household_id,
  date_trunc('month', e.happened_on::timestamp),
  e.type;

-- ---------------------------------------------------------------------------
-- Indexes (aligned with app query patterns)
-- ---------------------------------------------------------------------------

create index if not exists categories_parent_id_idx on public.categories (parent_id);
create index if not exists categories_user_id_type_idx
  on public.categories (user_id, type)
  where parent_id is null;
create index if not exists categories_order_idx
  on public.categories (user_id, type, parent_id, "order");
create index if not exists categories_user_household_idx
  on public.categories (user_id, household_id);

create index if not exists entries_user_happened_on_idx
  on public.entries (user_id, happened_on desc);
create index if not exists entries_category_id_idx on public.entries (category_id);
create index if not exists entries_user_household_happened_idx
  on public.entries (user_id, household_id, happened_on desc);
create index if not exists entries_user_repeat_idx
  on public.entries (user_id, repeat_id, happened_on)
  where repeat_id is not null;

create index if not exists household_members_user_id_idx
  on public.household_members (user_id);

-- ---------------------------------------------------------------------------
-- Row Level Security
-- ---------------------------------------------------------------------------

alter table public.households enable row level security;
alter table public.household_members enable row level security;
alter table public.categories enable row level security;
alter table public.entries enable row level security;

-- Personal mode (household_id IS NULL) — used by the app today.
-- Policy names are stable so follow-up migrations can drop/replace them.

drop policy if exists categories_select_personal on public.categories;
create policy categories_select_personal
  on public.categories for select
  using (auth.uid() = user_id and household_id is null);

drop policy if exists categories_insert_personal on public.categories;
create policy categories_insert_personal
  on public.categories for insert
  with check (auth.uid() = user_id and household_id is null);

drop policy if exists categories_update_personal on public.categories;
create policy categories_update_personal
  on public.categories for update
  using (auth.uid() = user_id and household_id is null)
  with check (auth.uid() = user_id and household_id is null);

drop policy if exists categories_delete_personal on public.categories;
create policy categories_delete_personal
  on public.categories for delete
  using (auth.uid() = user_id and household_id is null);

drop policy if exists entries_select_personal on public.entries;
create policy entries_select_personal
  on public.entries for select
  using (auth.uid() = user_id and household_id is null);

drop policy if exists entries_insert_personal on public.entries;
create policy entries_insert_personal
  on public.entries for insert
  with check (auth.uid() = user_id and household_id is null);

drop policy if exists entries_update_personal on public.entries;
create policy entries_update_personal
  on public.entries for update
  using (auth.uid() = user_id and household_id is null)
  with check (auth.uid() = user_id and household_id is null);

drop policy if exists entries_delete_personal on public.entries;
create policy entries_delete_personal
  on public.entries for delete
  using (auth.uid() = user_id and household_id is null);

-- 参照するカテゴリも本人のものに限る（外部キーは行レベルセキュリティを通らないため）。
-- migration 20261231150000_* と同じ内容。

drop policy if exists categories_insert_own_parent on public.categories;
create policy categories_insert_own_parent
  on public.categories as restrictive for insert
  with check (
    parent_id is null
    or exists (select 1 from public.categories p where p.id = categories.parent_id and p.user_id = auth.uid())
  );

drop policy if exists categories_update_own_parent on public.categories;
create policy categories_update_own_parent
  on public.categories as restrictive for update
  using (true)
  with check (
    parent_id is null
    or exists (select 1 from public.categories p where p.id = categories.parent_id and p.user_id = auth.uid())
  );

drop policy if exists entries_insert_own_category on public.entries;
create policy entries_insert_own_category
  on public.entries as restrictive for insert
  with check (
    category_id is null
    or exists (select 1 from public.categories c where c.id = entries.category_id and c.user_id = auth.uid())
  );

drop policy if exists entries_update_own_category on public.entries;
create policy entries_update_own_category
  on public.entries as restrictive for update
  using (true)
  with check (
    category_id is null
    or exists (select 1 from public.categories c where c.id = entries.category_id and c.user_id = auth.uid())
  );

-- Household tables: minimal policies for future sharing. The app does not call these yet.
-- members_insert is intentionally NOT created; see harden migration.

drop policy if exists households_select_member on public.households;
create policy households_select_member
  on public.households for select
  using (
    exists (
      select 1
      from public.household_members hm
      where hm.household_id = households.id
        and hm.user_id = auth.uid()
    )
  );

drop policy if exists household_members_select_own on public.household_members;
create policy household_members_select_own
  on public.household_members for select
  using (auth.uid() = user_id);

-- ---------------------------------------------------------------------------
-- Privileges (post-hardening baseline; migration 20260828150000_* is idempotent)
-- ---------------------------------------------------------------------------

revoke all on table public.households from anon;
revoke all on table public.household_members from anon;
revoke all on table public.categories from anon;
revoke all on table public.entries from anon;
revoke all on table public.v_monthly_totals from anon;

revoke all on table public.households from authenticated;
revoke all on table public.household_members from authenticated;
revoke all on table public.categories from authenticated;
revoke all on table public.entries from authenticated;
revoke all on table public.v_monthly_totals from authenticated;

grant select, insert, update, delete on table public.households to authenticated;
grant select, insert, update, delete on table public.household_members to authenticated;
grant select, insert, update, delete on table public.categories to authenticated;
grant select, insert, update, delete on table public.entries to authenticated;
grant select on table public.v_monthly_totals to authenticated;

-- ---------------------------------------------------------------------------
-- Category uniqueness (personal mode) — matches migration 20260907140000_*
-- ---------------------------------------------------------------------------

create unique index if not exists categories_unique_parent_personal
  on public.categories (user_id, type, trim(name))
  where parent_id is null and household_id is null;

create unique index if not exists categories_unique_child_personal
  on public.categories (user_id, parent_id, trim(name))
  where parent_id is not null and household_id is null;

-- ---------------------------------------------------------------------------
-- RPC: 「毎月くり返す」の登録と、まとめての変更（migration 20270101120000_* と同じ内容）
-- ---------------------------------------------------------------------------

create or replace function public.create_fixed_expense_entries(
  p_type text,
  p_amount numeric,
  p_category_id uuid,
  p_note text,
  p_happened_on_dates date[],
  p_repeat_id uuid default null
)
returns integer
language plpgsql
security invoker
set search_path = public
as $$
declare
  -- p_repeat_id を渡さない古いアプリからの登録にも、印を付ける
  v_repeat_id uuid := coalesce(p_repeat_id, gen_random_uuid());
  d date;
  inserted integer := 0;
begin
  if auth.uid() is null then
    raise exception 'not authenticated';
  end if;

  if p_type not in ('income', 'expense') then
    raise exception 'invalid entry type';
  end if;

  if p_amount is null or p_amount <= 0 then
    raise exception 'amount must be positive';
  end if;

  if p_happened_on_dates is null or array_length(p_happened_on_dates, 1) is null then
    raise exception 'at least one date is required';
  end if;

  foreach d in array p_happened_on_dates loop
    insert into public.entries (
      type,
      amount,
      happened_on,
      category_id,
      note,
      user_id,
      household_id,
      repeat_id
    )
    values (
      p_type,
      p_amount,
      d,
      p_category_id,
      p_note,
      auth.uid(),
      null,
      v_repeat_id
    );
    inserted := inserted + 1;
  end loop;

  return inserted;
end;
$$;

revoke all on function public.create_fixed_expense_entries(text, numeric, uuid, text, date[], uuid) from public, anon;
grant execute on function public.create_fixed_expense_entries(text, numeric, uuid, text, date[], uuid) to authenticated;

-- p_changes には、変えた項目だけを入れる（type / amount / category_id / note / happened_on）。
-- 対象は、開いている記録と同じくり返しで、その変更前の日付以降の記録。日付は、開いている1件だけを変える。
create or replace function public.update_repeat_entries(p_entry_id uuid, p_changes jsonb)
returns integer
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_repeat_id uuid;
  v_from date;
  updated integer;
begin
  if auth.uid() is null then
    raise exception 'not authenticated';
  end if;

  select e.repeat_id, e.happened_on
    into v_repeat_id, v_from
    from public.entries e
    where e.id = p_entry_id and e.user_id = auth.uid() and e.household_id is null;

  if v_repeat_id is null then
    raise exception 'repeat entry not found';
  end if;

  update public.entries e
    set
      type = case when p_changes ? 'type' then p_changes ->> 'type' else e.type end,
      amount = case when p_changes ? 'amount' then (p_changes ->> 'amount')::numeric else e.amount end,
      category_id = case when p_changes ? 'category_id' then (p_changes ->> 'category_id')::uuid else e.category_id end,
      note = case when p_changes ? 'note' then p_changes ->> 'note' else e.note end,
      happened_on = case
        when e.id = p_entry_id and p_changes ? 'happened_on' then (p_changes ->> 'happened_on')::date
        else e.happened_on
      end
    where e.repeat_id = v_repeat_id
      and e.happened_on >= v_from
      and e.user_id = auth.uid()
      and e.household_id is null;

  get diagnostics updated = row_count;
  return updated;
end;
$$;

revoke all on function public.update_repeat_entries(uuid, jsonb) from public, anon;
grant execute on function public.update_repeat_entries(uuid, jsonb) to authenticated;

-- ---------------------------------------------------------------------------
-- 「将来の見通し」の試算の条件（migration 20270101180000_* と同じ内容）
-- ---------------------------------------------------------------------------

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

-- ---------------------------------------------------------------------------
-- 月の予算（migration 20270102090000_* と同じ内容）
-- ある月の予算は、start_month がその月以前の行のうち、いちばん新しいものを使う
-- ---------------------------------------------------------------------------

create table if not exists public.monthly_budgets (
  user_id uuid not null references auth.users (id) on delete cascade,
  -- この予算を使い始める月の1日
  start_month date not null,
  -- 変動費と特別費の予算（円）。null は、予算に入れない
  variable_amount integer,
  special_amount integer,
  primary key (user_id, start_month),
  constraint monthly_budgets_first_day check (extract(day from start_month) = 1),
  constraint monthly_budgets_variable_positive check (variable_amount > 0),
  constraint monthly_budgets_special_positive check (special_amount > 0)
);

alter table public.monthly_budgets enable row level security;

drop policy if exists monthly_budgets_select_own on public.monthly_budgets;
create policy monthly_budgets_select_own
  on public.monthly_budgets for select
  using (auth.uid() = user_id);

drop policy if exists monthly_budgets_insert_own on public.monthly_budgets;
create policy monthly_budgets_insert_own
  on public.monthly_budgets for insert
  with check (auth.uid() = user_id);

drop policy if exists monthly_budgets_update_own on public.monthly_budgets;
create policy monthly_budgets_update_own
  on public.monthly_budgets for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists monthly_budgets_delete_own on public.monthly_budgets;
create policy monthly_budgets_delete_own
  on public.monthly_budgets for delete
  using (auth.uid() = user_id);

revoke all on table public.monthly_budgets from anon;
revoke all on table public.monthly_budgets from authenticated;
grant select, insert, update, delete on table public.monthly_budgets to authenticated;

-- ---------------------------------------------------------------------------
-- 毎月の記録が終わるお知らせで「終える」を選んだくり返し（migration 20270102120000_* と同じ内容）
-- ---------------------------------------------------------------------------

create table if not exists public.finished_repeats (
  user_id uuid not null references auth.users (id) on delete cascade,
  repeat_id uuid not null,
  -- 「終える」を選んだときの、最後の記録の日付。続きを登録したあとにまた終わるときは、もう一度知らせる
  last_on date not null,
  primary key (user_id, repeat_id)
);

alter table public.finished_repeats enable row level security;

drop policy if exists finished_repeats_select_own on public.finished_repeats;
create policy finished_repeats_select_own
  on public.finished_repeats for select
  using (auth.uid() = user_id);

drop policy if exists finished_repeats_insert_own on public.finished_repeats;
create policy finished_repeats_insert_own
  on public.finished_repeats for insert
  with check (auth.uid() = user_id);

drop policy if exists finished_repeats_update_own on public.finished_repeats;
create policy finished_repeats_update_own
  on public.finished_repeats for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists finished_repeats_delete_own on public.finished_repeats;
create policy finished_repeats_delete_own
  on public.finished_repeats for delete
  using (auth.uid() = user_id);

revoke all on table public.finished_repeats from anon;
revoke all on table public.finished_repeats from authenticated;
grant select, insert, update, delete on table public.finished_repeats to authenticated;
