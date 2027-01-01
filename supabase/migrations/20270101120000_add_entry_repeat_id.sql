-- 「毎月くり返す」で作った記録に、同じくり返しと分かる印（repeat_id）を付ける。
--
-- すでにある記録は変更しない（印は null のまま）。何度実行しても同じ結果になる。
-- 新しいアプリを出す前に実行する。実行したあとも、古いアプリはそのまま動く。

begin;

alter table public.entries add column if not exists repeat_id uuid;

create index if not exists entries_user_repeat_idx
  on public.entries (user_id, repeat_id, happened_on)
  where repeat_id is not null;

-- 引数の違う同名の関数が2つあると、どちらを呼ぶか決まらずエラーになるので、古いほうを消す
drop function if exists public.create_fixed_expense_entries(text, numeric, uuid, text, date[]);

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

-- くり返しの記録を、ある月から後ろだけまとめて直す。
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

commit;

-- API に、列と関数の変更を知らせる
notify pgrst, 'reload schema';
