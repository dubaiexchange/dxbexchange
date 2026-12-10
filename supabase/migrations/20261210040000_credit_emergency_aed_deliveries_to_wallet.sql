create unique index if not exists wallet_transactions_emergency_aed_reference_key
on public.wallet_transactions(reference_code)
where reference_code like 'DXB-EM-%';

create or replace function public.admin_deliver_emergency_aed_order(p_order_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_admin uuid := auth.uid();
  v_order public.emergency_aed_orders%rowtype;
  v_inserted integer := 0;
  v_balance numeric(14,2);
begin
  if v_admin is null or not exists (
    select 1 from public.admin_users a where a.user_id = v_admin
  ) then
    raise exception 'Administrator access is required';
  end if;

  select * into v_order
  from public.emergency_aed_orders
  where id = p_order_id
  for update;

  if not found then
    raise exception 'Emergency AED order not found';
  end if;

  if v_order.status not in ('aed_ready','delivered') then
    raise exception 'Only an AED-ready or already-delivered order can be credited';
  end if;

  if v_order.status = 'aed_ready' then
    update public.emergency_aed_orders
    set status = 'delivered',
        delivered_by = v_admin,
        delivered_at = now(),
        updated_at = now()
    where id = v_order.id;
  end if;

  insert into public.wallet_accounts(user_id,balance,currency,updated_at)
  values(v_order.user_id,0,'AED',now())
  on conflict (user_id) do nothing;

  select wa.balance into v_balance
  from public.wallet_accounts wa
  where wa.user_id = v_order.user_id
  for update;

  if not found then
    raise exception 'Customer wallet account could not be created';
  end if;

  if v_order.aed_amount is null or v_order.aed_amount <= 0 then
    raise exception 'Invalid AED order amount';
  end if;

  if exists (
    select 1 from public.wallet_accounts wa
    where wa.user_id = v_order.user_id and upper(wa.currency::text) <> 'AED'
  ) then
    raise exception 'Customer main wallet currency is not AED';
  end if;

  insert into public.wallet_transactions(
    user_id,transaction_type,amount,currency,reference_code,description
  )
  values(
    v_order.user_id,'credit',v_order.aed_amount,'AED',v_order.reference,
    'Emergency AED buy order credited to main wallet'
  )
  on conflict (reference_code) where (reference_code like 'DXB-EM-%') do nothing;

  get diagnostics v_inserted = row_count;

  if v_inserted = 1 then
    update public.wallet_accounts
    set balance = balance + v_order.aed_amount,
        updated_at = now()
    where user_id = v_order.user_id
    returning balance into v_balance;
  end if;

  return jsonb_build_object(
    'order_id',v_order.id,
    'reference',v_order.reference,
    'status','delivered',
    'credited',v_inserted = 1,
    'credited_amount',case when v_inserted = 1 then v_order.aed_amount else 0 end,
    'wallet_balance',v_balance
  );
end;
$$;

revoke all on function public.admin_deliver_emergency_aed_order(uuid) from public, anon;
grant execute on function public.admin_deliver_emergency_aed_order(uuid) to authenticated;
