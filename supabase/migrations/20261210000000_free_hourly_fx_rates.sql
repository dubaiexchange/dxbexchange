-- Dubai Exchange: shared free hourly AED reference rates.
-- The production changes were applied directly during the platform audit;
-- this migration records the schema and scheduled refresh for reproducible environments.

alter table public.fx_rates
  add column if not exists provider text,
  add column if not exists provider_updated_at timestamptz,
  add column if not exists fetched_at timestamptz,
  add column if not exists is_test boolean not null default false;

drop policy if exists fx_rates_public_read_active on public.fx_rates;
create policy fx_rates_public_read_active
  on public.fx_rates
  for select
  to anon, authenticated
  using (is_active = true);

grant select on public.fx_rates to anon, authenticated;

create table if not exists public.fx_refresh_tokens (
  token_hash text primary key,
  purpose text not null default 'scheduled_fx_refresh',
  created_at timestamptz not null default now()
);
alter table public.fx_refresh_tokens enable row level security;
revoke all on public.fx_refresh_tokens from public, anon, authenticated;

insert into public.fx_refresh_tokens(token_hash,purpose)
select encode(digest(decrypted_secret,'sha256'),'hex'),'scheduled_fx_refresh'
from vault.decrypted_secrets
where name='fx_refresh_secret'
on conflict(token_hash) do nothing;

-- Recreate the hourly job using the existing Vault secret.
select cron.unschedule(jobid) from cron.job
where jobname in ('refresh-test-fx-rates-daily','refresh-test-fx-rates-hourly');

select cron.schedule(
  'refresh-test-fx-rates-hourly',
  '0 * * * *',
  $job$
  select net.http_post(
    url := 'https://aawcwiyjkthvljoipfie.supabase.co/functions/v1/refresh-test-fx-rates',
    headers := jsonb_build_object(
      'Content-Type','application/json',
      'x-fx-refresh-secret',(select decrypted_secret from vault.decrypted_secrets where name='fx_refresh_secret')
    ),
    body := '{}'::jsonb
  );
  $job$
);
