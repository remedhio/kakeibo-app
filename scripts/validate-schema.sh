#!/usr/bin/env bash
# Validates that supabase/schema.sql defines columns and objects referenced by the app.
set -euo pipefail

SCHEMA="${1:-supabase/schema.sql}"

if [[ ! -f "$SCHEMA" ]]; then
  echo "Missing $SCHEMA" >&2
  exit 1
fi

content="$(cat "$SCHEMA")"

require() {
  local label="$1"
  local pattern="$2"
  if ! grep -qE "$pattern" <<<"$content"; then
    echo "FAIL: $label (pattern: $pattern)" >&2
    exit 1
  fi
  echo "OK: $label"
}

require "categories table" 'create table if not exists public\.categories'
require "entries table" 'create table if not exists public\.entries'
require "households table" 'create table if not exists public\.households'
require "household_members table" 'create table if not exists public\.household_members'
require "v_monthly_totals view" 'create or replace view public\.v_monthly_totals'

# App-used columns (lib/categories.ts, app/(tabs)/*)
for col in user_id household_id parent_id '"order"' happened_on category_id repeat_id created_at; do
  require "column $col" "$col"
done

require "categories RLS" 'enable row level security'
require "entries_select_personal policy" 'entries_select_personal'
for policy in categories_insert_own_parent categories_update_own_parent entries_insert_own_category entries_update_own_category; do
  require "$policy policy" "create policy $policy"
done
require "anon revoke" 'revoke all on table public\.categories from anon'
require "unique parent index" 'categories_unique_parent_personal'
require "unique child index" 'categories_unique_child_personal'
require "fixed expense rpc" 'function public\.create_fixed_expense_entries'
require "fixed expense repeat id" 'p_repeat_id uuid default null'
require "repeat update rpc" 'function public\.update_repeat_entries'
require "simulation_plans table" 'create table if not exists public\.simulation_plans'
for policy in select insert update delete; do
  require "simulation_plans_${policy}_own policy" "create policy simulation_plans_${policy}_own"
done
require "simulation_plans RLS" 'alter table public\.simulation_plans enable row level security'
require "simulation_plans anon revoke" 'revoke all on table public\.simulation_plans from anon'
require "simulation_plans revision trigger" 'create trigger simulation_plans_set_revision'
require "monthly_budgets table" 'create table if not exists public\.monthly_budgets'
for policy in select insert update delete; do
  require "monthly_budgets_${policy}_own policy" "create policy monthly_budgets_${policy}_own"
done
require "monthly_budgets RLS" 'alter table public\.monthly_budgets enable row level security'
require "monthly_budgets anon revoke" 'revoke all on table public\.monthly_budgets from anon'
require "finished_repeats table" 'create table if not exists public\.finished_repeats'
for policy in select insert update delete; do
  require "finished_repeats_${policy}_own policy" "create policy finished_repeats_${policy}_own"
done
require "finished_repeats RLS" 'alter table public\.finished_repeats enable row level security'
require "finished_repeats anon revoke" 'revoke all on table public\.finished_repeats from anon'

echo "Schema validation passed."
