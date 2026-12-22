-- SkillSync schema (Supabase / PostgreSQL)
-- Auth is handled by Supabase Auth (auth.users). Everything else lives in `public`.

-- ───────────────────────── Tables ─────────────────────────

create table public.profiles (
  id          uuid primary key references auth.users (id) on delete cascade,
  name        text not null check (char_length(name) between 1 and 100),
  email       text not null,
  bio         text not null default '' check (char_length(bio) <= 1000),
  college     text not null default '',
  degree      text not null default '',
  year        smallint check (year between 1 and 8),
  skills      text[] not null default '{}',
  github_url  text not null default '',
  linkedin_url text not null default '',
  availability text not null default '',
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index profiles_skills_idx on public.profiles using gin (skills);

create table public.projects (
  id          uuid primary key default gen_random_uuid(),
  title       text not null check (char_length(title) between 3 and 120),
  description text not null check (char_length(description) between 10 and 4000),
  skills      text[] not null default '{}',
  status      text not null default 'recruiting'
              check (status in ('planning','recruiting','in_progress','completed')),
  lead_id     uuid not null references public.profiles (id) on delete cascade,
  max_members smallint not null default 5 check (max_members between 1 and 50),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index projects_skills_idx on public.projects using gin (skills);
create index projects_lead_idx on public.projects (lead_id);

create table public.project_members (
  project_id uuid not null references public.projects (id) on delete cascade,
  user_id    uuid not null references public.profiles (id) on delete cascade,
  role       text not null default 'member',
  joined_at  timestamptz not null default now(),
  primary key (project_id, user_id)
);
create index project_members_user_idx on public.project_members (user_id);

-- One table for both "join a project" and "let's collaborate" requests.
create table public.requests (
  id           uuid primary key default gen_random_uuid(),
  type         text not null check (type in ('join','collab')),
  from_id      uuid not null references public.profiles (id) on delete cascade,
  to_id        uuid not null references public.profiles (id) on delete cascade,
  project_id   uuid references public.projects (id) on delete cascade,
  message      text not null default '' check (char_length(message) <= 1000),
  status       text not null default 'pending'
               check (status in ('pending','accepted','rejected','cancelled')),
  created_at   timestamptz not null default now(),
  responded_at timestamptz,
  check (from_id <> to_id),
  check (type <> 'join' or project_id is not null)
);
create unique index requests_one_pending_idx
  on public.requests (from_id, to_id, type, coalesce(project_id, '00000000-0000-0000-0000-000000000000'::uuid))
  where status = 'pending';
create index requests_to_idx   on public.requests (to_id, status);
create index requests_from_idx on public.requests (from_id, status);

create table public.shoutouts (
  id          uuid primary key default gen_random_uuid(),
  author_id   uuid not null references public.profiles (id) on delete cascade,
  title       text not null check (char_length(title) between 3 and 120),
  description text not null check (char_length(description) between 10 and 2000),
  skills      text[] not null default '{}',
  category    text not null default 'academic'
              check (category in ('academic','personal','startup','other')),
  urgency     text not null default 'medium'
              check (urgency in ('low','medium','high','urgent')),
  deadline    date,
  status      text not null default 'active' check (status in ('active','closed')),
  created_at  timestamptz not null default now()
);
create index shoutouts_status_idx on public.shoutouts (status, created_at desc);

create table public.resources (
  id          uuid primary key default gen_random_uuid(),
  author_id   uuid not null references public.profiles (id) on delete cascade,
  title       text not null check (char_length(title) between 3 and 120),
  url         text not null check (url ~* '^https?://'),
  description text not null default '' check (char_length(description) <= 1000),
  category    text not null default 'other'
              check (category in ('course','article','video','tool','book','other')),
  tags        text[] not null default '{}',
  created_at  timestamptz not null default now()
);

create table public.resource_votes (
  resource_id uuid not null references public.resources (id) on delete cascade,
  user_id     uuid not null references public.profiles (id) on delete cascade,
  primary key (resource_id, user_id)
);

create table public.notifications (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references public.profiles (id) on delete cascade,
  type       text not null,
  title      text not null,
  body       text not null default '',
  link       text not null default '',
  read       boolean not null default false,
  created_at timestamptz not null default now()
);
create index notifications_user_idx on public.notifications (user_id, read, created_at desc);

-- ───────────────────────── Triggers ─────────────────────────

create function public.touch_updated_at() returns trigger
language plpgsql as $$
begin new.updated_at = now(); return new; end $$;

create trigger profiles_touch before update on public.profiles
  for each row execute function public.touch_updated_at();
create trigger projects_touch before update on public.projects
  for each row execute function public.touch_updated_at();

-- New auth user -> profile row.
create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, name, email)
  values (
    new.id,
    coalesce(nullif(trim(new.raw_user_meta_data ->> 'name'), ''), split_part(new.email, '@', 1)),
    new.email
  );
  return new;
end $$;

create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- Project lead is always a member.
create function public.add_lead_as_member() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.project_members (project_id, user_id, role)
  values (new.id, new.lead_id, 'lead') on conflict do nothing;
  return new;
end $$;

create trigger projects_add_lead after insert on public.projects
  for each row execute function public.add_lead_as_member();

-- Notify on new request / on response.
create function public.notify_request() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  from_name text; proj_title text;
begin
  select name into from_name from public.profiles where id = new.from_id;
  if new.project_id is not null then
    select title into proj_title from public.projects where id = new.project_id;
  end if;

  if tg_op = 'INSERT' then
    insert into public.notifications (user_id, type, title, body, link)
    values (
      new.to_id, 'request_received',
      case when new.type = 'join'
           then from_name || ' wants to join ' || coalesce(proj_title, 'your project')
           else from_name || ' wants to collaborate with you' end,
      new.message, '/requests'
    );
  elsif tg_op = 'UPDATE' and old.status = 'pending' and new.status in ('accepted','rejected') then
    insert into public.notifications (user_id, type, title, body, link)
    values (
      new.from_id, 'request_' || new.status,
      case when new.type = 'join'
           then 'Your request to join ' || coalesce(proj_title, 'a project') || ' was ' || new.status
           else 'Your collaboration request was ' || new.status end,
      '',
      case when new.project_id is not null then '/projects/' || new.project_id else '/requests' end
    );
  end if;
  return new;
end $$;

create trigger requests_notify_ins after insert on public.requests
  for each row execute function public.notify_request();
create trigger requests_notify_upd after update of status on public.requests
  for each row execute function public.notify_request();

-- ───────────────────────── Business-logic RPCs ─────────────────────────
-- Clients cannot write to `requests` / `project_members` directly (no RLS insert policy);
-- they go through these functions, which enforce the rules.

create function public.send_request(
  p_type text, p_to uuid, p_project uuid default null, p_message text default ''
) returns public.requests
language plpgsql security definer set search_path = public as $$
declare
  me uuid := auth.uid();
  target uuid := p_to;
  proj public.projects;
  result public.requests;
begin
  if me is null then raise exception 'Not authenticated' using errcode = '28000'; end if;
  if p_type not in ('join','collab') then raise exception 'Invalid request type'; end if;

  if p_type = 'join' then
    select * into proj from public.projects where id = p_project;
    if not found then raise exception 'Project not found'; end if;
    if exists (select 1 from public.project_members where project_id = proj.id and user_id = me) then
      raise exception 'You are already a member of this project';
    end if;
    if proj.status = 'completed' then raise exception 'This project is completed'; end if;
    if (select count(*) from public.project_members where project_id = proj.id) >= proj.max_members then
      raise exception 'This project is full';
    end if;
    target := proj.lead_id;
  end if;

  if target is null or target = me then raise exception 'Invalid recipient'; end if;

  begin
    insert into public.requests (type, from_id, to_id, project_id, message)
    values (p_type, me, target, case when p_type = 'join' then p_project end, left(coalesce(p_message,''), 1000))
    returning * into result;
  exception when unique_violation then
    raise exception 'You already have a pending request here';
  end;
  return result;
end $$;

create function public.respond_to_request(p_id uuid, p_status text)
returns public.requests
language plpgsql security definer set search_path = public as $$
declare
  me uuid := auth.uid();
  r public.requests;
  proj public.projects;
begin
  if me is null then raise exception 'Not authenticated' using errcode = '28000'; end if;
  if p_status not in ('accepted','rejected') then raise exception 'Invalid status'; end if;

  select * into r from public.requests where id = p_id for update;
  if not found or r.to_id <> me then raise exception 'Request not found'; end if;
  if r.status <> 'pending' then raise exception 'Request was already handled'; end if;

  if p_status = 'accepted' and r.type = 'join' then
    select * into proj from public.projects where id = r.project_id;
    if (select count(*) from public.project_members where project_id = proj.id) >= proj.max_members then
      raise exception 'This project is full';
    end if;
    insert into public.project_members (project_id, user_id) values (r.project_id, r.from_id)
      on conflict do nothing;
  end if;

  update public.requests set status = p_status, responded_at = now()
  where id = p_id returning * into r;
  return r;
end $$;

create function public.cancel_request(p_id uuid) returns public.requests
language plpgsql security definer set search_path = public as $$
declare r public.requests;
begin
  update public.requests set status = 'cancelled', responded_at = now()
  where id = p_id and from_id = auth.uid() and status = 'pending'
  returning * into r;
  if not found then raise exception 'Request not found'; end if;
  return r;
end $$;

-- Returns true if the vote is now set, false if it was removed.
create function public.toggle_resource_vote(p_resource uuid) returns boolean
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'Not authenticated' using errcode = '28000'; end if;
  if exists (select 1 from public.resource_votes where resource_id = p_resource and user_id = me) then
    delete from public.resource_votes where resource_id = p_resource and user_id = me;
    return false;
  end if;
  insert into public.resource_votes (resource_id, user_id) values (p_resource, me);
  return true;
end $$;

revoke execute on function public.send_request, public.respond_to_request,
  public.cancel_request, public.toggle_resource_vote from public, anon;
grant  execute on function public.send_request, public.respond_to_request,
  public.cancel_request, public.toggle_resource_vote to authenticated;

-- ───────────────────────── Row Level Security ─────────────────────────

alter table public.profiles        enable row level security;
alter table public.projects        enable row level security;
alter table public.project_members enable row level security;
alter table public.requests        enable row level security;
alter table public.shoutouts       enable row level security;
alter table public.resources       enable row level security;
alter table public.resource_votes  enable row level security;
alter table public.notifications   enable row level security;

-- profiles: any signed-in user can browse; you edit only your own.
create policy profiles_select on public.profiles for select to authenticated using (true);
create policy profiles_update on public.profiles for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());

-- projects: browse all; only the lead writes.
create policy projects_select on public.projects for select to authenticated using (true);
create policy projects_insert on public.projects for insert to authenticated with check (lead_id = auth.uid());
create policy projects_update on public.projects for update to authenticated
  using (lead_id = auth.uid()) with check (lead_id = auth.uid());
create policy projects_delete on public.projects for delete to authenticated using (lead_id = auth.uid());

-- project_members: readable; a member may leave, the lead may remove others. Joining is via RPC only.
create policy members_select on public.project_members for select to authenticated using (true);
create policy members_delete on public.project_members for delete to authenticated using (
  role <> 'lead' and (
    user_id = auth.uid()
    or exists (select 1 from public.projects p where p.id = project_id and p.lead_id = auth.uid())
  )
);

-- requests: visible to the two parties; all writes go through RPCs.
create policy requests_select on public.requests for select to authenticated
  using (from_id = auth.uid() or to_id = auth.uid());

-- shoutouts
create policy shoutouts_select on public.shoutouts for select to authenticated using (true);
create policy shoutouts_insert on public.shoutouts for insert to authenticated with check (author_id = auth.uid());
create policy shoutouts_update on public.shoutouts for update to authenticated
  using (author_id = auth.uid()) with check (author_id = auth.uid());
create policy shoutouts_delete on public.shoutouts for delete to authenticated using (author_id = auth.uid());

-- resources
create policy resources_select on public.resources for select to authenticated using (true);
create policy resources_insert on public.resources for insert to authenticated with check (author_id = auth.uid());
create policy resources_delete on public.resources for delete to authenticated using (author_id = auth.uid());
create policy votes_select on public.resource_votes for select to authenticated using (true);

-- notifications: private to the owner.
create policy notif_select on public.notifications for select to authenticated using (user_id = auth.uid());
create policy notif_update on public.notifications for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy notif_delete on public.notifications for delete to authenticated using (user_id = auth.uid());

-- Column-level hardening: clients may only change these profile / project columns.
revoke update on public.profiles from authenticated;
grant  update (name, bio, college, degree, year, skills, github_url, linkedin_url, availability)
  on public.profiles to authenticated;
revoke update on public.projects from authenticated;
grant  update (title, description, skills, status, max_members) on public.projects to authenticated;
revoke update on public.notifications from authenticated;
grant  update (read) on public.notifications to authenticated;
