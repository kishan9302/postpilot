begin;
alter table public.posts add column if not exists approved_at timestamptz,
 add column if not exists linkedin_post_id text, add column if not exists linkedin_post_url text;

create view public.pp_due with(security_invoker=true) as
 select c.user_id,c.id from public.campaigns c join public.automation_settings s using(user_id)
 cross join lateral (select now() at time zone s.pp_zone as localnow) clock
 where c.status='active' and localnow::time>=s.posting_time::time
 and (s.frequency<>'weekdays' or extract(isodow from localnow)<=5)
 and exists(select from public.posts where campaign_id=c.id and status='scheduled')
 and not exists(select from public.posts p where p.campaign_id=c.id and
 (p.status in ('generating','pending_approval','publishing','approved','failed','rejected')
 or (greatest(p.pp_started,p.published_at) at time zone s.pp_zone)::date >= localnow::date - case when s.frequency='weekly' then 6 else 0 end));
revoke all on public.pp_due from public,anon,authenticated;
grant select on public.pp_due to service_role;

create function public.pp_step(u uuid,c uuid,op text,p uuid default null,v uuid default null,body text default null)
returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare item posts; camp campaigns; prefs automation_settings;
begin
 select * into strict camp from campaigns where id=c and user_id=u for update;
 if camp.status<>'active' and op not in ('finish','fail','published','unknown','recover','delivery_error') then raise exception 'Campaign paused'; end if;
 select * into strict prefs from automation_settings where user_id=u;
 if op in ('generate','schedule','retry','edit') and (select count(*) from pp_events where user_id=u and created_at>now()-interval '1 minute' and event in ('generate','schedule','retry','edit'))>=6 then raise exception 'Slow down'; end if;
 if op='retry' and exists(select from posts where id=p and status='failed' and pp_started is null and content is not null) then raise exception 'Review legacy failure before retry'; end if;
 if op='schedule' and not exists(select from pp_due where id=c) then raise exception 'Not due'; end if;
 if op in ('generate','schedule','retry') then
 if exists(select from posts where campaign_id=c and status in ('generating','pending_approval','approved','publishing') and (op<>'retry' or id is distinct from p)) then raise exception 'Review current post first'; end if;
 select * into strict item from posts where campaign_id=c and user_id=u and status<>'published' order by day_number limit 1 for update;
 if not ((op in ('generate','schedule') and item.status='scheduled') or (op='retry' and item.id=p and item.pp_version=v and item.status in ('failed','rejected','pending_approval'))) or (op='retry' and (p is null or v is null)) then raise exception 'Review current post first'; end if;
 update posts set status='generating',generation_id=gen_random_uuid(),pp_started=now(),pp_until=now()+interval '3 minutes',pp_error=null,pp_version=gen_random_uuid(),pp_approved=null where id=item.id returning * into item;
 else
 select * into strict item from posts where campaign_id=c and user_id=u and id=p and pp_version=v for update;
 if op='recover' and item.status='generating' and item.pp_until<=now() then
 update posts set status='failed',pp_error='Generation timed out. Retry this topic.',pp_until=null where id=p;
 elsif op='recover' and item.status='publishing' and item.pp_until<=now() then
 update posts set pp_error='Verify LinkedIn before reconciliation',pp_until=null where id=p;
 elsif op='fail' and item.status='generating' then
 update posts set status='failed',pp_error=body,pp_until=null where id=p;
 elsif ((op='finish' and item.status='generating' and item.pp_until>now()) or (op='edit' and item.status in ('pending_approval','approved'))) and length(trim(body)) between 1 and 2800 then
 update posts set status='pending_approval',content=body,pp_until=now()+interval '24 hours',pp_version=gen_random_uuid(),pp_error=null where id=p;
 elsif op='delivery_error' and item.status='pending_approval' then
 update posts set pp_error='Telegram unavailable. Review here.' where id=p;
 elsif op='reject' and item.status='pending_approval' and item.pp_until>now() then
 update posts set status='rejected',pp_until=null,pp_error=null where id=p;
 elsif op='approve' and item.status='pending_approval' and item.pp_until>now() and length(trim(item.content))>0 then
 update posts set status='publishing',approved_at=now(),pp_approved=content,pp_until=now()+interval '3 minutes',pp_error=null where id=p;
 elsif op='unknown' and item.status='publishing' then
 update posts set pp_error='Verify LinkedIn before reconciliation',pp_until=null where id=p;
 elsif op='published' and item.status='publishing' and item.pp_approved=item.content and body ~ '^urn:li:(share|ugcPost):[0-9]+$' then
 update posts set status='published',published_at=now(),linkedin_post_id=body,linkedin_post_url='https://www.linkedin.com/feed/update/'||body||'/',pp_urn=body,pp_until=null,pp_error=null where id=p;
 if not exists(select from posts where campaign_id=c and status<>'published') then update campaigns set status='completed' where id=c; end if;
 else raise exception 'Expired or invalid transition'; end if;
 select * into strict item from posts where id=p;
 end if;
 insert into pp_events(user_id,post_id,version,event) values(u,item.id,item.pp_version,op);
 return jsonb_build_object('post',to_jsonb(item),'campaign',to_jsonb(camp),'settings',to_jsonb(prefs));
end $$;
revoke all on function public.pp_step from public,anon,authenticated;
grant execute on function public.pp_step to service_role;
-- Allow a full lease after cutover for legacy workers. Never repeat an uncertain publication.
update public.posts set pp_until=now()+interval '3 minutes' where status in ('generating','publishing') and pp_until is null;
commit;