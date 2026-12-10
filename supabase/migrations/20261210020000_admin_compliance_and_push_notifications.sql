-- Device push registration and dispatch for Dubai Exchange.
-- The push_dispatch_secret is provisioned separately in Supabase Vault.
create table if not exists public.push_tokens (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  expo_push_token text not null,
  platform text not null check (platform in ('ios','android')),
  app_role text not null default 'customer' check (app_role in ('customer','admin')),
  is_active boolean not null default true,
  last_seen_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(user_id,expo_push_token)
);
create index if not exists push_tokens_active_user_idx on public.push_tokens(user_id) where is_active=true;
alter table public.push_tokens enable row level security;
drop policy if exists "Users manage their own push tokens" on public.push_tokens;
create policy "Users manage their own push tokens" on public.push_tokens
  for all to authenticated using (user_id=auth.uid()) with check (user_id=auth.uid());
grant select,insert,update,delete on public.push_tokens to authenticated;

alter table public.app_notifications add column if not exists push_sent_at timestamptz;

create or replace function public.is_valid_push_dispatch_secret(p_secret text)
returns boolean
language sql
security definer
set search_path=''
as $
  select exists(
    select 1 from vault.decrypted_secrets
    where name='push_dispatch_secret' and decrypted_secret=p_secret
  );
$;
revoke all on function public.is_valid_push_dispatch_secret(text) from public, anon, authenticated;
grant execute on function public.is_valid_push_dispatch_secret(text) to service_role;

create or replace function public.dispatch_app_notification_push()
returns trigger
language plpgsql
security definer
set search_path=''
as $$
declare
  v_secret text;
begin
  select decrypted_secret into v_secret
  from vault.decrypted_secrets where name='push_dispatch_secret' limit 1;
  if coalesce(v_secret,'')='' then
    raise warning 'Push dispatch secret is not configured; in-app notification was saved but push was not sent.';
    return new;
  end if;
  perform net.http_post(
    url := 'https://aawcwiyjkthvljoipfie.supabase.co/functions/v1/dispatch-push',
    headers := jsonb_build_object('Content-Type','application/json','x-push-secret',v_secret),
    body := jsonb_build_object('notification_id',new.id),
    timeout_milliseconds := 5000
  );
  return new;
end;
$$;

drop trigger if exists trg_dispatch_app_notification_push on public.app_notifications;
create trigger trg_dispatch_app_notification_push
after insert on public.app_notifications
for each row execute function public.dispatch_app_notification_push();
