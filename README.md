# SkillSync

A student collaboration platform: find teammates by skill, start or join projects, ask the community for help with skill shoutouts, and share learning resources.

**Stack:** Next.js 15 (App Router) · React 19 · Tailwind CSS 4 · **Supabase** (PostgreSQL + Auth + Row Level Security). There is no separate API server: the browser talks to Supabase directly, and all permissions are enforced in SQL (RLS policies and `security definer` functions).

## Features

| Area | What you can do |
|---|---|
| Auth | Email/password sign up and log in (Supabase Auth, httpOnly-cookie session), protected routes, logout |
| Profile | Name, college, degree, year, bio, skills, availability, GitHub/LinkedIn |
| People | Search by name/bio/college, filter by skill, results ranked by skill overlap, send a collaboration request |
| Projects | Browse/search/filter, create, edit, delete (lead only), team list, leave, remove a member (lead) |
| Requests | "Request to join" and collaboration requests; recipients accept/decline, senders cancel; accepting adds the member (capacity-checked) |
| Shoutouts | Post a skill request, "I can help", close/reopen/delete your own |
| Resources | Share links, upvote, search and filter by type |
| Dashboard | Your projects, requests awaiting reply, recommended projects and shoutouts matching your skills |
| Notifications | In-app bell: new requests and responses (created by database triggers) |

## Quick start (about 5 minutes)

### 1. Create a Supabase project
Create a free project at <https://supabase.com>.

### 2. Create the tables and load sample data
In the Supabase dashboard open **SQL Editor** and run, in order:

1. `supabase/migrations/0001_schema.sql`: tables, triggers, RLS, functions
2. `supabase/seed.sql`: 12 demo students, 8 projects, requests, shoutouts, resources

(With the Supabase CLI you can instead run `supabase db reset`, which applies both.)

### 3. Configure the app
```bash
cp .env.example .env.local
```
Fill in `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` (Project Settings → API).

### 4. Authentication settings (Authentication → Providers → Email)
- For quick testing, **turn off "Confirm email"** so new sign-ups can log in immediately. With it on, sign-up shows a "check your email" screen, and the link returns to `/auth/callback`.
- If you keep confirmation on, add `http://localhost:3000/**` (and your production URL) under Authentication → URL Configuration → Redirect URLs.

### 5. Run
```bash
npm install
npm run dev        # http://localhost:3000
```

### Demo accounts
All seeded users share the password **`Password123!`**:
`aarav@skillsync.demo` (full-stack, leads *Virtual Study Rooms*, has pending requests), `priya@…`, `rohan@…`, `ananya@…`, `karthik@…`, `sneha@…`, `vikram@…`, `meera@…`, `arjun@…`, `divya@…`, `imran@…`, `tanvi@…` (all `@skillsync.demo`).

> The seed script deletes and recreates only `*@skillsync.demo` users, so it is safe to re-run. **Do not run it against a production project with real users unless you want the demo data there.**

### Suggested walkthrough
1. Log in as `aarav@skillsync.demo`. The dashboard shows two requests waiting for you.
2. **Requests → Incoming**: accept Meera's request to join *Virtual Study Rooms*, then open the project to see her on the team.
3. **Projects**: open *Campus Event Hub* and press **Request to join**. Log in as `ananya@skillsync.demo` in another browser; the bell shows the notification, and **Requests** lets her accept.
4. **People**: filter by `Figma`, send a collaboration request.
5. **Shoutouts** and **Resources**: post, "I can help", upvote.

## Project layout
```
app/                  Next.js routes (pages are client components that query Supabase)
components/           Navbar, notification bell, cards, modals, form pieces
context/AuthContext   Session + profile state (Supabase Auth)
lib/supabase/         Browser/server clients, session-refresh middleware helper
lib/queries.js        PostgREST select strings shared by pages and tests
middleware.js         Refreshes the session cookie; redirects private routes to /login
supabase/migrations/  The database schema (SQL)
supabase/seed.sql     Sample data
supabase/tests/       SQL-level tests (RLS and RPC rules)
tests/                Unit, API-integration and browser (Playwright) tests
```

### How the backend works
- **Row Level Security** on every table: signed-in users can read profiles/projects/shoutouts/resources; you can only change your own rows; requests and notifications are visible only to the people involved.
- **Business rules live in SQL functions**: `send_request`, `respond_to_request`, `cancel_request`, `toggle_resource_vote`. Clients cannot insert into `requests` or `project_members` directly, so rules such as "no duplicate pending requests", "project full", and "only the recipient can respond" cannot be bypassed.
- **Triggers** create the profile for each new auth user, add the project lead as a member, and generate notifications.
- Only the anon key is used in the browser. **Never put the `service_role` key in `.env.local` or client code.**

## Testing
```bash
npm test            # unit tests (fast, no services)
npm run test:db     # applies migration + seed to a throwaway local Postgres, runs RLS/RPC assertions
npm run test:api    # + PostgREST: runs the app's real queries through supabase-js with RLS
npm run test:e2e    # + Next dev server and Playwright: full browser walkthrough
```
`test:db` needs PostgreSQL server binaries. `test:api` and `test:e2e` additionally need a [`postgrest`](https://github.com/PostgREST/postgrest/releases) binary (`POSTGREST_BIN=/path/to/postgrest npm run test:api`); `test:e2e` needs Playwright browsers installed. These tests use a local Postgres with a minimal stand-in for Supabase's `auth` schema, so they never touch a real Supabase project. Auth itself (GoTrue) is Supabase's own service and is not re-tested here.

## Deploying
1. Deploy to Vercel (or any Node host) with the two `NEXT_PUBLIC_SUPABASE_*` environment variables.
2. In Supabase → Authentication → URL Configuration, set **Site URL** to your production URL and add it to **Redirect URLs**.
3. Do **not** run `seed.sql` in production unless you want demo users.

## Troubleshooting
- **Redirected to `/setup`**: the environment variables are missing; restart `npm run dev` after editing `.env.local`.
- **"Invalid login credentials" for a demo user**: run `seed.sql` again; make sure it finished without errors.
- **Sign-up works but I can't log in**: email confirmation is on. Confirm via the email, or disable it for testing.
- **Empty lists after logging in**: the migration was not applied, or RLS rejected the query; check the browser console and Supabase logs.
