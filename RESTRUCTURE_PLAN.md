# SkillSync: Restructure Plan (prototype → testable product)

## 1. Current state (audit)

**Stack:** Next.js 15 (App Router, JS) + Tailwind 4 + MongoDB/Mongoose. Frontend and backend live in one app (`app/api/*`). EmailJS sends email. Auth is custom JWT kept in `localStorage`. `next-auth` is installed and partly configured but unused.

**What works (roughly):** signup/login, user directory and search, profile edit, shoutouts (create/list), collab requests between users (stored on the `User` doc), and a seed route.

### Blocking defects
| # | Problem | Where |
|---|---|---|
| 1 | Projects are split across **three disconnected data sources**: Mongo (`GET/POST /api/projects`), an **in-memory array** (`lib/store.js`, used by `/api/projects/[id]`), and **hard-coded arrays** in `app/projects/page.js`. Created projects never show up, and edits are lost on restart. | `app/projects/page.js`, `lib/store.js` |
| 2 | `projects/[id]/join/route.js` redeclares `request` as a `const` inside a function that has a `request` parameter, so it throws at runtime. `collab-requests/[id]` PUT has the same bug. | both files |
| 3 | `join-request` route populates `owner`, but the schema field is `lead`. It also reads `decoded.name` and `decoded.email`, which are not in the JWT. | `projects/join-request/route.js` |
| 4 | **No authorization** on `PUT/DELETE /api/projects/[id]`, `PUT /api/users/[id]`, `PUT /api/collab-requests/[id]`, or `GET /api/collab-requests/[id]`. Anyone can edit or delete anything. | `app/api/**` |
| 5 | `GET /api/seed` **wipes the DB with no auth**. | `api/seed/route.js` |
| 6 | Secrets and PII are hard-coded: the EmailJS public key and service ID in source, `'your-secret-key'` as the JWT fallback, a real student email and name in seed and sample data, and `localhost:3001` links. | `lib/email.js`, `layout.js`, `api/users|profile` |
| 7 | `@emailjs/browser` is called **server-side**, which doesn't work in Node. Emails silently fail. | `lib/email.js`, `api/test-email` |
| 8 | Two competing auth systems (`next-auth` and custom JWT). Three auth endpoints (`login`, `register`, `signup`) disagree on role (`'student'` is not in the `enum`) and on JWT shape. | `lib/auth.js`, `api/auth/*` |
| 9 | Duplicated and dead code: `next.config.js` and `.mjs`, `shoutout` and `shoutouts` pages, `app/test/neha.js`, `lib/test-db.js`, `emailjs-init.js`, unused `@shadcn/ui`, and `components/EmailSender.js`. | repo-wide |
| 10 | No `.env.example`, no real README, no tests, no CI, no input validation, no pagination (`totalPages` is faked), unescaped `$regex` search input (ReDoS risk), and no rate limiting. | repo-wide |

## 2. Target architecture

Keep it a single Next.js deployable. Splitting out Express adds no value at this size. Add a clear **service layer** so the "backend" is separable later.

```
skillsync/
├─ src/
│  ├─ app/
│  │  ├─ (public)/        landing, about, help, login, signup
│  │  ├─ (app)/           dashboard, projects, projects/[id], projects/new,
│  │  │                   people, people/[id], shoutouts, resources, profile, requests
│  │  └─ api/v1/          thin route handlers only (parse → validate → service → respond)
│  ├─ server/
│  │  ├─ db/              connect.js, models/{User,Project,Shoutout,Request,Notification}.js
│  │  ├─ services/        auth, users, projects, requests, shoutouts, mail
│  │  ├─ validators/      zod schemas (shared with the client)
│  │  └─ lib/             auth (JWT/cookie), errors, rateLimit, env (zod-validated)
│  ├─ components/         ui/ (button, input, modal, toast), features/ (ProjectCard, …)
│  ├─ hooks/              useAuth, useProjects, … (SWR or React Query)
│  └─ lib/                apiClient.js, constants.js
├─ scripts/               seed.js (CLI, dev-only), create-admin.js
├─ tests/                 unit (vitest), api (vitest + mongodb-memory-server), e2e (playwright)
├─ docs/                  ARCHITECTURE.md, API.md
├─ .env.example · docker-compose.yml · Dockerfile · .github/workflows/ci.yml
```

### Key decisions
- **Auth:** one system. Use JWT in an **httpOnly, SameSite=Lax cookie** (drop `localStorage` and `next-auth`, or keep `next-auth` alone). Add `middleware.js` to protect `(app)` routes. Provide `requireAuth()` and `requireOwner()` helpers for every mutating route. Add logout and password change. Optional later: email verification and reset.
- **Data model (Mongo):**
  - `User` (name, email, passwordHash, role, skills, bio, education, links, avatar).
  - `Project` (title, description, skills, status, lead, members[], timestamps).
  - **New `Request` collection** (`type: join|collab`, `from`, `to`, `project?`, `message`, `status`, timestamps). This replaces `User.collabRequests` and `Project.joinRequests`. Add unique partial index to prevent duplicate pending requests.
  - `Shoutout` (kept; add owner-only edit/close). New `Notification`. Indexes on `skills`, text index on name/bio/title.
- **API (REST, `/api/v1`):** consistent `{data, error:{code,message}}` envelope, zod validation, real pagination (`?page&limit`), regex-escaped search.
  - `auth`: `POST signup|login|logout`, `GET me`.
  - `users`: `GET /` (search, skills filter), `GET/PATCH /:id` (self only).
  - `projects`: `GET /`, `POST /`, `GET/PATCH/DELETE /:id` (lead only).
  - `requests`: `POST /` (join or collab), `GET /?box=incoming|outgoing`, `PATCH /:id` (recipient accepts or rejects; accepting a join request adds the member).
  - `shoutouts`: `GET /`, `POST /`, `PATCH|DELETE /:id`.
- **Email:** move to a server-side provider (Resend/Nodemailer SMTP, or EmailJS REST with the private key), behind one `mail` service. Failures are logged, never block the request. In-app notifications are the source of truth.
- **Config:** a zod-validated `env.js` that fails fast. No secrets in source. Rotate the already-committed EmailJS keys.
- **Frontend:** replace hard-coded data with API-backed hooks. Add loading, empty and error states. Make pages responsive. Add a shared form component, accessible modals, and toasts. Merge `shoutout` and `shoutouts`. Pages needed: dashboard (my projects, incoming and outgoing requests, matched people and projects by skill), a request inbox, project detail with member list and join button, and a profile view.
- **Resources page:** either back it with a `Resource` model (title, link, tags, upvotes) or remove it from the nav. Decision needed (see §5).

## 3. Phased execution

| Phase | Scope | Exit criteria |
|---|---|---|
| **0. Hygiene** (½ day) | Rotate and remove hard-coded keys. Delete dead files and duplicate config. Remove unused deps. Add `.env.example`, ESLint/Prettier, and a README with setup steps. Move to `src/` and add the `@/` alias. | `npm run lint` and `npm run build` pass on a clean clone |
| **1. Backend foundation** (2 days) | `env`, db connect, models (incl. `Request`), error and validation helpers, auth service and cookie flow, middleware, `requireAuth/Owner`. Seed CLI replaces the `/api/seed` route. | Auth API tests green. Unauthenticated writes return 401 |
| **2. Core APIs** (2–3 days) | Users, projects, requests (join and collab, accept and reject, membership update), shoutouts. Pagination and safe search. Mail service. | API integration test suite green (mongodb-memory-server). `docs/API.md` written |
| **3. Frontend rebuild** (3–4 days) | `AuthProvider` over cookie session. Data hooks. Rewrite projects, project detail, new project, people, profile, dashboard and inbox, shoutouts. Shared UI kit and states. | Every page uses real data and no mock arrays remain (`grep` check) |
| **4. Quality and release** (2 days) | Unit and E2E tests (signup → create project → request → accept). Rate limiting on auth. Security headers. A11y pass. Dockerfile and compose (app + mongo). CI (lint, test, build). Deploy to Vercel + Atlas. | CI green. E2E passes against a seeded DB. Deployed URL works |

## 4. Definition of "ready to test"
1. `cp .env.example .env.local && docker compose up` (or `npm i && npm run seed && npm run dev`) gives a working app with demo accounts.
2. Core flow works end to end: sign up → complete profile → create or find a project → send join/collab request → recipient is notified (in-app and email) → accept → member appears on the project.
3. No page uses hard-coded or in-memory data. No endpoint mutates data without checking identity and ownership.
4. Automated tests and CI pass. Docs cover setup, API, and the seeded test accounts.

## 5. Open decisions (defaults assumed if you don't say otherwise)
- **Keep a single Next.js app** (recommended) vs. a separate Express API.
- **JS vs. TypeScript:** default is stay on JS with zod and JSDoc. TS can be a later phase.
- **Resources page:** default is a simple `Resource` model with link sharing.
- **Email provider:** default is Resend or SMTP via Nodemailer. EmailJS stays only if you need it.
- **Hosting:** default is Vercel + MongoDB Atlas.
- **Roles:** is the `admin` role (moderation) needed for v1? Default is no.

## 6. Risks
- The real student name and email in `sampleData.js` and `seed` should be replaced with fake data before the repo is shared.
- The EmailJS public key, service ID and template names are already in git history. Treat them as exposed and rotate.
- Moving collab requests out of `User` needs a one-off migration if any real data exists in Mongo.
