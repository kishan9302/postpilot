begin;
create table public.pp_bridge(id int primary key check(id=1),digest text not null);
alter table public.pp_bridge enable row level security;
revoke all on public.pp_bridge from public,anon,authenticated;
grant insert,update,select on public.pp_bridge to service_role;
create table public.pp_decisions(version uuid primary key, user_id uuid not null references auth.users, post_id uuid not null references public.posts,campaign_id uuid not null references public.campaigns,chat text not null,created_at timestamptz default now(),handled_at timestamptz);
alter table public.pp_decisions enable row level security;
revoke all on public.pp_decisions from public,anon,authenticated;
grant select,update on public.pp_decisions to service_role;
create function public.pp_telegram(sender text,action text) returns jsonb language plpgsql security definer set search_path='' as $$
declare v uuid; u uuid; c uuid; p uuid; h text:=current_setting('request.headers',true)::jsonb->>'x-postpilot-secret';
begin
 if h is null or not exists(select from public.pp_bridge where digest=encode(sha256(convert_to(h,'UTF8')),'hex')) then raise exception 'Unauthorized';end if;
 if sender !~ '^[0-9]{1,19}$' then raise exception 'Invalid account';end if;
 v:=right(action,36)::uuid;
 if action='/start '||v::text then
 update public.pp_accounts set chat=sender,pair=null,pair_until=null where pair=v and pair_until>now() and (chat is null or chat=sender);
 return jsonb_build_object('ok',found);
 end if;
 select a.user_id,d.id,d.campaign_id into u,p,c from public.pp_accounts a join public.posts d on a.user_id=d.user_id join public.campaigns k on k.id=d.campaign_id and k.user_id=a.user_id where a.chat=sender and d.pp_version=v and d.status='pending_approval' and d.pp_until>now() and k.status='active';
 if p is null then return '{"ok":false}'::jsonb;end if;
 if action='reject:'||v::text then perform public.pp_step(u,c,'reject',p,v);
 elsif action='approve:'||v::text then
 perform 1 from public.campaigns where id=c and status='active' for update;
 if not found then return '{"ok":false}'::jsonb;end if;
 update public.posts set status='approved',pp_approved=content,approved_at=now() where id=p and pp_version=v and status='pending_approval' and pp_until>now() and length(trim(content)) between 1 and 2800;
 if not found then return '{"ok":false}'::jsonb;end if;
 insert into public.pp_decisions(version,user_id,post_id,campaign_id,chat) values(v,u,p,c,sender);
 insert into public.pp_events(user_id,post_id,version,event) values(u,p,v,'approved');
 else return '{"ok":false}'::jsonb;end if;
 return '{"ok":true}'::jsonb;
end $$;
revoke execute on function public.pp_telegram from public,authenticated;
grant execute on function public.pp_telegram to anon;
create function public.pp_dispatch(u uuid,c uuid,p uuid,v uuid) returns jsonb language plpgsql security definer set search_path='' as $$
declare item public.posts;
begin
 perform 1 from public.campaigns where id=c and user_id=u and status='active' for update;
 if not found then raise exception 'Paused';end if;
 update public.pp_decisions d set handled_at=now() where d.version=v and d.post_id=p and d.user_id=u and d.campaign_id=c and d.handled_at is null and exists(select from public.pp_accounts a where a.user_id=u and a.chat=d.chat);
 if not found then raise exception 'No verified approval';end if;
 update public.posts set status='publishing',pp_until=now()+interval '3 minutes' where id=p and campaign_id=c and user_id=u and pp_version=v and status='approved' and pp_approved=content and pp_until>now() returning * into strict item;
 return jsonb_build_object('post',to_jsonb(item),'settings',(select to_jsonb(s) from public.automation_settings s where s.user_id=u));
end $$;
revoke execute on function public.pp_dispatch from public,anon,authenticated;
grant execute on function public.pp_dispatch to service_role;
notify pgrst,'reload schema';
commit;
