-- 毎月の記録が終わるお知らせで「終える」を選んだことを、本人のスマホとPCで共有するために保存する。
--
-- 今ある表と記録は変更しない。何度実行しても同じ結果になる。
-- 新しいアプリを出す前に実行する。実行したあとも、古いアプリはそのまま動く。

begin;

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

commit;

-- API に、表の追加を知らせる
notify pgrst, 'reload schema';
