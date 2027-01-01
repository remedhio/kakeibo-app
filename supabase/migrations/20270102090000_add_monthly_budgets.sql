-- 月の予算を、本人のスマホとPCで共有するために保存する。予算を変えた月ごとに1行。
--
-- ある月の予算は、start_month がその月以前の行のうち、いちばん新しいものを使う。
-- 今月の予算を変えても、過去の月の予算は変わらない。
--
-- 今ある表と記録は変更しない。何度実行しても同じ結果になる。
-- 新しいアプリを出す前に実行する。実行したあとも、古いアプリはそのまま動く。

begin;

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

commit;

-- API に、表の追加を知らせる
notify pgrst, 'reload schema';
