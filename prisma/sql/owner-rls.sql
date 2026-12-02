-- Run after enabling RLS on each owner-only table in Supabase.
-- The profile role is maintained in public.users and is never trusted from client input.
create or replace function public.current_app_role() returns text language sql stable security definer set search_path = public as $$
  select role::text from public.users where id = auth.uid() and is_active = true limit 1;
$$;

alter table public.payment_ledgers enable row level security;
alter table public.expense_categories enable row level security;
alter table public.suppliers enable row level security;
alter table public.purchase_orders enable row level security;
alter table public.supplier_payments enable row level security;
alter table public.accounting_periods enable row level security;
alter table public.audit_logs enable row level security;

create policy "owners can manage payment ledgers" on public.payment_ledgers for all using (public.current_app_role() = 'OWNER') with check (public.current_app_role() = 'OWNER');
create policy "owners can manage expense categories" on public.expense_categories for all using (public.current_app_role() = 'OWNER') with check (public.current_app_role() = 'OWNER');
create policy "owners can manage suppliers" on public.suppliers for all using (public.current_app_role() = 'OWNER') with check (public.current_app_role() = 'OWNER');
create policy "owners can manage purchase orders" on public.purchase_orders for all using (public.current_app_role() = 'OWNER') with check (public.current_app_role() = 'OWNER');
create policy "owners can manage supplier payments" on public.supplier_payments for all using (public.current_app_role() = 'OWNER') with check (public.current_app_role() = 'OWNER');
create policy "owners can manage accounting periods" on public.accounting_periods for all using (public.current_app_role() = 'OWNER') with check (public.current_app_role() = 'OWNER');
create policy "owners can read audit logs" on public.audit_logs for select using (public.current_app_role() = 'OWNER');
