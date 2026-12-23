begin;
create table if not exists public.profiles(id uuid primary key references auth.users,full_name text,email text,avatar_url text,linkedin_connected boolean default false,telegram_connected boolean default false);
create table if not exists public.automation_settings(user_id uuid primary key references auth.users,posting_time time default '09:00',frequency text default 'daily',language text default 'English',writing_tone text default 'Professional',notifications_enabled boolean default true);
alter table public.automation_settings add column if not exists pp_zone text not null default 'Asia/Kolkata';
alter table public.automation_settings add constraint pp_preferences check(frequency in ('daily','weekly','weekdays') and language in ('English','Hindi','Hinglish') and writing_tone in ('Professional','Friendly','Educational','Storytelling')) not valid;
create function public.pp_zone_check() returns trigger language plpgsql set search_path='' as $$
begin
 if not exists(select from pg_timezone_names where name=new.pp_zone) then raise exception 'Invalid timezone'; end if;
 return new;
end $$;
create trigger pp_zone before insert or update of pp_zone on public.automation_settings for each row execute function public.pp_zone_check();
create table if not exists public.campaigns(id uuid primary key default gen_random_uuid(),user_id uuid references auth.users,name text,status text,total_posts int,created_at timestamptz default now());
create table if not exists public.posts(id uuid primary key default gen_random_uuid(),user_id uuid references auth.users,campaign_id uuid references public.campaigns,day_number int,topic text,status text,content text,scheduled_at timestamptz,published_at timestamptz,unique(campaign_id,day_number));
alter table public.posts add column if not exists generation_id uuid,
 add column pp_version uuid not null default gen_random_uuid(),
 add column pp_until timestamptz, add column pp_started timestamptz,
 add column pp_urn text unique, add column pp_error text,
 add column pp_approved text;
create table public.pp_accounts(user_id uuid primary key references auth.users,chat text unique,pair uuid unique,pair_until timestamptz,member text unique,credential text,expires timestamptz);
create table public.pp_events(user_id uuid references auth.users,post_id uuid references public.posts,version uuid,event text,created_at timestamptz default now());
create index pp_recent on public.pp_events(user_id,created_at);
create index pp_queue on public.posts(campaign_id,status,day_number);
alter table public.pp_accounts enable row level security;
revoke all on public.pp_accounts from public,anon,authenticated;
grant select,insert,update on public.pp_accounts to service_role;
do $$
declare t text; k text; f record;
begin
 foreach t in array array['profiles','automation_settings','campaigns','posts','pp_events'] loop
 k:=case when t='profiles' then 'id' else 'user_id' end;
 execute format('alter table public.%I enable row level security',t);
 execute format('revoke all on public.%I from public,anon,authenticated',t);
 execute format('grant select on public.%I to authenticated,service_role',t);
 execute format('create policy pp_limit on public.%I as restrictive for all to authenticated using (%I=auth.uid()) with check (%I=auth.uid())',t,k,k);
 execute format('create policy pp_read on public.%I for select to authenticated using (%I=auth.uid())',t,k);
 end loop;
 if to_regclass('public.execution_logs') is not null then
 alter table public.execution_logs enable row level security;
 revoke all on public.execution_logs from public,anon,authenticated;
 end if;
 if to_regclass('public.dashboard_stats') is not null then
 alter view public.dashboard_stats set (security_invoker=true);
 end if;
 for f in select oid::regprocedure as signature from pg_proc where pronamespace='public'::regnamespace and proname in ('claim_post','finish_generation','create_campaign','toggle_campaign','handle_new_customer','postpilot_update_timestamp') loop
 execute format('revoke execute on function %s from public,anon,authenticated',f.signature);
 end loop;
end $$;
grant update(posting_time,frequency,language,writing_tone,notifications_enabled,pp_zone) on public.automation_settings to authenticated;
create policy pp_save on public.automation_settings for update to authenticated using(user_id=auth.uid()) with check(user_id=auth.uid());

create function public.pp_signup() returns trigger language plpgsql security definer set search_path='' as $$
begin
 insert into public.profiles(id,email,full_name,avatar_url) values(new.id,new.email,coalesce(new.raw_user_meta_data->>'full_name',split_part(new.email,'@',1)),new.raw_user_meta_data->>'avatar_url') on conflict do nothing;
 insert into public.automation_settings(user_id) values(new.id) on conflict do nothing;
 return new;
end $$;
do $$ begin
 if not exists(select from pg_trigger join pg_proc on tgfoid=pg_proc.oid where tgrelid='auth.users'::regclass and proname='handle_new_customer') then
 create trigger pp_signup after insert on auth.users for each row execute function public.pp_signup();
 end if;
end $$;

create function public.pp_create(campaign_name text,topics text[]) returns void language plpgsql security definer set search_path=public,pg_temp as $$
declare u uuid:=auth.uid(); c uuid;
begin
 if u is null or coalesce(length(trim(campaign_name)),0) not between 1 and 120 or coalesce(cardinality(topics),0) not between 1 and 100 or exists(select from unnest(topics) x where coalesce(length(trim(x)),0) not between 1 and 400) then raise exception 'Check campaign name and topics'; end if;
 perform pg_advisory_xact_lock(hashtext(u::text));
 if exists(select from campaigns where user_id=u and status<>'completed') then raise exception 'Finish your current campaign first'; end if;
 insert into campaigns(user_id,name,status,total_posts) values(u,trim(campaign_name),'paused',cardinality(topics)) returning id into c;
 insert into posts(campaign_id,user_id,topic,day_number,status) select c,u,trim(x),i,'scheduled' from unnest(topics) with ordinality as t(x,i);
end $$;
create function public.pp_toggle(target_campaign uuid,expected text) returns void language plpgsql security definer set search_path=public,pg_temp as $$
begin
 if expected='active' then
 update campaigns set status='paused' where id=target_campaign and user_id=auth.uid() and status::text=expected;
 else
 update campaigns set status='active' where id=target_campaign and user_id=auth.uid() and status::text=expected and status<>'completed';
 end if;
 if not found then raise exception 'Refresh campaign'; end if;
end $$;
revoke execute on function public.pp_signup(),public.pp_create(text,text[]),public.pp_toggle(uuid,text) from public,anon;
grant execute on function public.pp_create(text,text[]),public.pp_toggle(uuid,text) to authenticated;
commit;