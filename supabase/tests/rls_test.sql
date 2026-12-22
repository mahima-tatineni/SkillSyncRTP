-- Behavioural tests for RLS + RPCs. Run after migration + seed. Any failed assertion aborts with an error.
\set ON_ERROR_STOP on
create or replace function pg_temp.as_user(n int) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-' || lpad(n::text, 12, '0'), false);
  execute 'set role authenticated';
end $$;
create or replace function pg_temp.assert(cond boolean, msg text) returns void language plpgsql as $$
begin if not cond then raise exception 'ASSERTION FAILED: %', msg; end if; end $$;
create or replace function pg_temp.raises(stmt text) returns boolean language plpgsql as $$
begin execute stmt; return false; exception when others then return true; end $$;

-- seed sanity
select pg_temp.assert((select count(*) from public.profiles) = 12, '12 profiles created via trigger');
select pg_temp.assert((select count(*) from public.project_members m join public.projects p on p.id=m.project_id and p.lead_id=m.user_id and m.role='lead') = 8, 'leads auto-added as members');
select pg_temp.assert((select count(*) from public.notifications) >= 6, 'seed requests produced notifications');

-- user 1 (Aarav) can read everything but only his own requests
select pg_temp.as_user(1);
select pg_temp.assert((select count(*) from public.projects) = 8, 'user sees all projects');
select pg_temp.assert((select count(*) from public.requests where from_id <> auth.uid() and to_id <> auth.uid()) = 0, 'requests limited to parties');
select pg_temp.assert((select count(*) from public.notifications where user_id <> auth.uid()) = 0, 'notifications private');

-- cannot write requests / members directly, cannot edit others' data
select pg_temp.assert(pg_temp.raises($q$insert into public.requests (type,from_id,to_id,message) values ('collab', auth.uid(), '00000000-0000-4000-8000-000000000002','x')$q$), 'direct request insert blocked');
select pg_temp.assert(pg_temp.raises($q$insert into public.project_members (project_id,user_id) values ('10000000-0000-4000-8000-000000000002', auth.uid())$q$), 'direct membership insert blocked');
update public.projects set title = 'hacked' where id = '10000000-0000-4000-8000-000000000002';  -- not his project
select pg_temp.assert((select title from public.projects where id='10000000-0000-4000-8000-000000000002') <> 'hacked', 'cannot edit others projects');
select pg_temp.assert(pg_temp.raises($q$update public.profiles set email='x@y.z' where id = auth.uid()$q$), 'cannot change profile email');
update public.profiles set bio = 'someone else' where id = '00000000-0000-4000-8000-000000000002';
select pg_temp.assert((select bio from public.profiles where id='00000000-0000-4000-8000-000000000002') <> 'someone else', 'cannot edit others profile');

-- send a join request for a project he is not in
select public.send_request('join', null, '10000000-0000-4000-8000-000000000002', 'hi');
select pg_temp.assert(pg_temp.raises($q$select public.send_request('join', null, '10000000-0000-4000-8000-000000000002', 'again')$q$), 'duplicate pending blocked');
select pg_temp.assert(pg_temp.raises($q$select public.send_request('join', null, '10000000-0000-4000-8000-000000000003', 'own project')$q$), 'cannot join own/member project');
select pg_temp.assert(pg_temp.raises($q$select public.send_request('join', null, '10000000-0000-4000-8000-000000000008', 'done')$q$), 'cannot join completed project');
select pg_temp.assert(pg_temp.raises($q$select public.send_request('collab', '00000000-0000-4000-8000-000000000001', null, 'me')$q$), 'cannot collab with self');

-- lead (user 3 Rohan) accepts -> member added, requester notified
select pg_temp.as_user(3);
select pg_temp.assert((select count(*) from public.requests where status='pending' and to_id = auth.uid()) = 2, 'lead sees 2 pending incoming');
select pg_temp.assert(pg_temp.raises($q$select public.respond_to_request((select id from public.requests where from_id='00000000-0000-4000-8000-000000000001' and to_id=auth.uid()), 'maybe')$q$), 'invalid status rejected');
select public.respond_to_request((select id from public.requests where from_id='00000000-0000-4000-8000-000000000001' and to_id=auth.uid() and status='pending'), 'accepted');
select pg_temp.assert(exists(select 1 from public.project_members where project_id='10000000-0000-4000-8000-000000000002' and user_id='00000000-0000-4000-8000-000000000001'), 'accepted join adds member');
select pg_temp.assert(pg_temp.raises($q$select public.respond_to_request((select id from public.requests where from_id='00000000-0000-4000-8000-000000000001' and to_id=auth.uid() limit 1), 'rejected')$q$), 'cannot re-handle');

-- a non-recipient cannot respond
select pg_temp.as_user(5);
select pg_temp.assert(pg_temp.raises($q$select public.respond_to_request((select id from public.requests where status='pending' limit 1), 'accepted')$q$), 'only recipient can respond');

-- capacity: project 2 max 4, has Rohan, Ananya, Aarav = 3; fill it, then the next join must fail
reset role; select pg_temp.as_user(6);
select public.send_request('join', null, '10000000-0000-4000-8000-000000000002', 'fill');
select pg_temp.as_user(3);
select public.respond_to_request((select id from public.requests where from_id='00000000-0000-4000-8000-000000000006' and project_id='10000000-0000-4000-8000-000000000002'), 'accepted');
select pg_temp.as_user(7);
select pg_temp.assert(pg_temp.raises($q$select public.send_request('join', null, '10000000-0000-4000-8000-000000000002', 'late')$q$), 'full project blocks requests');

-- requester notified
select pg_temp.as_user(1);
select pg_temp.assert(exists(select 1 from public.notifications where user_id=auth.uid() and type='request_accepted'), 'requester notified of acceptance');
-- cancel
select pg_temp.as_user(7);
select public.send_request('collab', '00000000-0000-4000-8000-000000000002', null, 'hey');
select public.cancel_request((select id from public.requests where from_id=auth.uid() and status='pending'));
select pg_temp.assert((select count(*) from public.requests where from_id=auth.uid() and status='pending') = 0, 'cancel works');

-- leaving / removing members
select pg_temp.as_user(6);
delete from public.project_members where project_id='10000000-0000-4000-8000-000000000002' and user_id=auth.uid();
select pg_temp.assert(not exists(select 1 from public.project_members where project_id='10000000-0000-4000-8000-000000000002' and user_id=auth.uid()), 'member can leave');
delete from public.project_members where project_id='10000000-0000-4000-8000-000000000002' and role='lead';
select pg_temp.assert(exists(select 1 from public.project_members where project_id='10000000-0000-4000-8000-000000000002' and role='lead'), 'lead cannot be removed');

-- votes toggle
select pg_temp.as_user(1);
select pg_temp.assert(pg_temp.raises($q$insert into public.resource_votes values ('20000000-0000-4000-8000-000000000001', auth.uid())$q$), 'no direct vote insert');
do $$ declare a boolean; b boolean; begin
  a := public.toggle_resource_vote('20000000-0000-4000-8000-000000000001');
  b := public.toggle_resource_vote('20000000-0000-4000-8000-000000000001');
  if a = b then raise exception 'ASSERTION FAILED: vote toggle'; end if; end $$;

-- anon sees nothing
reset role; set role anon;
select pg_temp.assert((select count(*) from public.profiles) = 0, 'anon sees no rows');
select pg_temp.assert(pg_temp.raises($q$select public.send_request('collab', '00000000-0000-4000-8000-000000000002')$q$), 'anon cannot call RPC');
reset role;
\echo ALL TESTS PASSED
