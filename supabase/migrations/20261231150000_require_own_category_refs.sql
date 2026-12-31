-- 記録とカテゴリが参照するカテゴリを、本人のものに限る。
--
-- 外部キーは行レベルセキュリティを通らないため、これまでは他人のカテゴリの ID を
-- parent_id / category_id に入れられた。
--
-- restrictive なので、既存のポリシーの名前や数に関係なく、すべてに追加で効く。
-- 既存の行は変更しない。何度実行しても同じ結果になる。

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
