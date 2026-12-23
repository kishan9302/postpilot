begin;
alter table public.pp_accounts add column oauth uuid unique,add column oauth_until timestamptz;
create function public.pp_connections() returns jsonb language sql stable security definer set search_path='' as $$
 select jsonb_build_object('telegram_connected',chat is not null,'linkedin_connected',coalesce(expires>now(),false)) from public.pp_accounts where user_id=auth.uid()
$$;
revoke execute on function public.pp_connections() from public,anon;
grant execute on function public.pp_connections() to authenticated;
commit;