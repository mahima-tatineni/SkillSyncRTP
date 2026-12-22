// Integration test: exercises the exact queries used by the pages (lib/queries.js) through
// supabase-js -> PostgREST -> Postgres with RLS, using locally minted JWTs.
// Run via `npm run test:api` (starts the stack), not plain `vitest`.
import crypto from 'node:crypto';
import http from 'node:http';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createClient } from '@supabase/supabase-js';
import { Q } from '@/lib/queries';
import { escapeFilter } from '@/lib/format';

const PGRST = process.env.PGRST_URL;
const SECRET = process.env.PGRST_JWT_SECRET;
const d = PGRST ? describe : describe.skip;

const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
const jwt = (sub, role = 'authenticated') => {
  const head = b64({ alg: 'HS256', typ: 'JWT' });
  const body = b64({ sub, role, aud: 'authenticated', exp: Math.floor(Date.now() / 1000) + 3600 });
  const sig = crypto.createHmac('sha256', SECRET).update(`${head}.${body}`).digest('base64url');
  return `${head}.${body}.${sig}`;
};
const uid = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;

let proxy, base;
const as = (n) => createClient(base, 'anon-key', {
  auth: { persistSession: false, autoRefreshToken: false },
  global: { headers: { Authorization: `Bearer ${jwt(uid(n))}` } },
});

beforeAll(async () => {
  if (!PGRST) return;
  // supabase-js calls <url>/rest/v1/...; PostgREST serves from the root.
  proxy = http.createServer((req, res) => {
    const r = http.request(PGRST + req.url.replace(/^\/rest\/v1/, ''), { method: req.method, headers: req.headers }, (up) => {
      res.writeHead(up.statusCode, up.headers); up.pipe(res);
    });
    req.pipe(r);
  });
  await new Promise((r) => proxy.listen(0, r));
  base = `http://127.0.0.1:${proxy.address().port}`;
});
afterAll(() => proxy?.close());

const ok = ({ data, error }) => { expect(error).toBeNull(); return data; };

d('page queries', () => {
  it('projects list: embeds lead and member count, filters and searches', async () => {
    const sb = as(1);
    const all = ok(await sb.from('projects').select(Q.projectList).order('created_at', { ascending: false }));
    expect(all).toHaveLength(8);
    expect(all[0].lead.name).toBeTruthy();
    expect(all[0].project_members[0].count).toBeGreaterThan(0);
    const term = escapeFilter('study');
    const hits = ok(await sb.from('projects').select(Q.projectList).or(`title.ilike.%${term}%,description.ilike.%${term}%`));
    expect(hits.map((p) => p.title)).toEqual(expect.arrayContaining(['AI Study Assistant', 'Virtual Study Rooms']));
    const rec = ok(await sb.from('projects').select(Q.projectList).eq('status', 'recruiting'));
    expect(rec.every((p) => p.status === 'recruiting')).toBe(true);
  });

  it('project detail: members with nested profiles', async () => {
    const p = ok(await as(1).from('projects').select(Q.projectDetail).eq('id', '10000000-0000-4000-8000-000000000005').maybeSingle());
    expect(p.lead.name).toBe('Karthik Reddy');
    expect(p.project_members).toHaveLength(4);
    expect(p.project_members.find((m) => m.role === 'lead').user.name).toBe('Karthik Reddy');
  });

  it('dashboard queries', async () => {
    const sb = as(1);
    const mine = ok(await sb.from('project_members').select(Q.myProjects).eq('user_id', uid(1)));
    expect(mine.map((m) => m.project.title)).toEqual(expect.arrayContaining(['Virtual Study Rooms', 'AI Study Assistant']));
    expect(mine[0].project.description).toBeTruthy();
    const incoming = ok(await sb.from('requests').select(Q.requestInbox).eq('to_id', uid(1)).eq('status', 'pending'));
    expect(incoming.length).toBe(2);
    expect(incoming[0].from.name).toBeTruthy();
  });

  it('requests page shows only my requests, both embeds resolved', async () => {
    const rows = ok(await as(3).from('requests').select(Q.requestList).order('created_at', { ascending: false }));
    expect(rows.length).toBeGreaterThan(0);
    expect(rows.every((r) => r.from_id === uid(3) || r.to_id === uid(3))).toBe(true);
    expect(rows[0].from.name && rows[0].to.name).toBeTruthy();
  });

  it('people search: text, skills overlap, ordering', async () => {
    const sb = as(1);
    const byText = ok(await sb.from('profiles').select(Q.personCard).neq('id', uid(1)).or('name.ilike.%priya%,bio.ilike.%priya%'));
    expect(byText.map((p) => p.name)).toEqual(['Priya Nair']);
    const bySkill = ok(await sb.from('profiles').select(Q.personCard).overlaps('skills', ['Figma']));
    expect(bySkill.map((p) => p.name).sort()).toEqual(['Ananya Iyer', 'Tanvi Bhatt']);
  });

  it('person page + shoutouts + resources', async () => {
    const sb = as(1);
    expect(ok(await sb.from('project_members').select(Q.personProjects).eq('user_id', uid(5))).length).toBe(3);
    const sh = ok(await sb.from('shoutouts').select(Q.shoutoutList).order('created_at', { ascending: false }));
    expect(sh).toHaveLength(5);
    expect(sh[0].author.name).toBeTruthy();
    const res = ok(await sb.from('resources').select(Q.resourceList));
    expect(res).toHaveLength(6);
    expect(res.some((r) => r.votes[0].count > 0)).toBe(true);
  });
});

d('mutations & security through the API', () => {
  it('create project -> lead auto-member; only lead can edit/delete', async () => {
    const a = as(2), b = as(3);
    const created = ok(await a.from('projects').insert({ title: 'Test project', description: 'A description long enough', skills: ['X'], lead_id: uid(2) }).select('id').single());
    const members = ok(await a.from('project_members').select('user_id,role').eq('project_id', created.id));
    expect(members).toEqual([{ user_id: uid(2), role: 'lead' }]);

    // can't create a project in someone else's name
    const forged = await b.from('projects').insert({ title: 'Forged', description: 'A description long enough', lead_id: uid(2) });
    expect(forged.error).not.toBeNull();

    // non-lead update/delete silently affect 0 rows
    await b.from('projects').update({ title: 'pwned' }).eq('id', created.id);
    await b.from('projects').delete().eq('id', created.id);
    expect(ok(await a.from('projects').select('title').eq('id', created.id).single()).title).toBe('Test project');

    ok(await a.from('projects').update({ status: 'in_progress' }).eq('id', created.id).select());
    ok(await a.from('projects').delete().eq('id', created.id).select());
  });

  it('join request flow via RPC: send -> inbox -> accept -> member, notification', async () => {
    const applicant = as(10), lead = as(2);
    ok(await applicant.rpc('send_request', { p_type: 'join', p_to: null, p_project: '10000000-0000-4000-8000-000000000001', p_message: 'Let me in' }));
    const dup = await applicant.rpc('send_request', { p_type: 'join', p_to: null, p_project: '10000000-0000-4000-8000-000000000001', p_message: 'again' });
    expect(dup.error.message).toMatch(/already have a pending/);

    const inbox = ok(await lead.from('requests').select(Q.requestList).eq('to_id', uid(2)).eq('status', 'pending').eq('from_id', uid(10)));
    expect(inbox).toHaveLength(1);
    ok(await lead.rpc('respond_to_request', { p_id: inbox[0].id, p_status: 'accepted' }));

    const detail = ok(await lead.from('projects').select(Q.projectDetail).eq('id', '10000000-0000-4000-8000-000000000001').single());
    expect(detail.project_members.map((m) => m.user.id)).toContain(uid(10));
    const notes = ok(await applicant.from('notifications').select('*').eq('type', 'request_accepted'));
    expect(notes.length).toBeGreaterThan(0);

    ok(await applicant.from('notifications').update({ read: true }).eq('read', false).select());
    expect(ok(await applicant.from('notifications').select('id').eq('read', false))).toHaveLength(0);
    // leave again to keep seed state tidy
    ok(await applicant.from('project_members').delete().eq('project_id', '10000000-0000-4000-8000-000000000001').eq('user_id', uid(10)).select());
  });

  it('profile: own update ok, email immutable, others untouchable', async () => {
    const me = as(4);
    const upd = ok(await me.from('profiles').update({ bio: 'new bio', skills: ['A', 'B'] }).eq('id', uid(4)).select().single());
    expect(upd.skills).toEqual(['A', 'B']);
    expect((await me.from('profiles').update({ email: 'evil@x.y' }).eq('id', uid(4))).error).not.toBeNull();
    const other = ok(await me.from('profiles').update({ bio: 'hacked' }).eq('id', uid(5)).select());
    expect(other).toHaveLength(0);
  });

  it('resources and shoutouts: author-only mutation, vote toggle', async () => {
    const a = as(6), b = as(7);
    const r = ok(await a.from('resources').insert({ author_id: uid(6), title: 'Some link', url: 'https://example.com' }).select().single());
    expect((await a.from('resources').insert({ author_id: uid(6), title: 'Bad link', url: 'javascript:alert(1)' })).error).not.toBeNull();
    expect(ok(await b.rpc('toggle_resource_vote', { p_resource: r.id }))).toBe(true);
    expect(ok(await b.rpc('toggle_resource_vote', { p_resource: r.id }))).toBe(false);
    expect(ok(await b.from('resources').delete().eq('id', r.id).select())).toHaveLength(0);
    expect(ok(await a.from('resources').delete().eq('id', r.id).select())).toHaveLength(1);

    const s = ok(await a.from('shoutouts').insert({ author_id: uid(6), title: 'Need help', description: 'Some real description', skills: ['SQL'] }).select().single());
    expect(ok(await b.from('shoutouts').update({ status: 'closed' }).eq('id', s.id).select())).toHaveLength(0);
    expect(ok(await a.from('shoutouts').update({ status: 'closed' }).eq('id', s.id).select())[0].status).toBe('closed');
    ok(await a.from('shoutouts').delete().eq('id', s.id));
  });

  it('unauthenticated clients see nothing', async () => {
    const anon = createClient(base, 'anon-key', { auth: { persistSession: false } });
    const res = await anon.from('profiles').select('id');
    expect(res.data ?? []).toHaveLength(0);
    expect((await anon.rpc('send_request', { p_type: 'collab', p_to: uid(1) })).error).not.toBeNull();
  });
});
