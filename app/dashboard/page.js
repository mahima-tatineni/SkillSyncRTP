'use client';

import Link from 'next/link';
import { ArrowRight, FolderKanban, Inbox, Megaphone } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { getSupabase } from '@/lib/supabase/client';
import { useAsync } from '@/lib/useAsync';
import { skillMatch, timeAgo } from '@/lib/format';
import { PROJECT_STATUS } from '@/lib/constants';
import ProjectCard from '@/components/ProjectCard';
import { Badge, Card, Container, EmptyState, ErrorBanner, LinkBtn, SkillTags, Spinner } from '@/components/common';

const Stat = ({ icon: Icon, label, value, href }) => (
  <Link href={href} className="focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 rounded-2xl">
    <Card className="flex items-center gap-4 transition-colors hover:border-indigo-400/60">
      <span className="rounded-xl bg-indigo-500/15 p-3 text-indigo-300"><Icon className="h-6 w-6" /></span>
      <div><p className="text-2xl font-bold">{value}</p><p className="text-sm text-gray-400">{label}</p></div>
    </Card>
  </Link>
);

export default function Dashboard() {
  const { user, profile } = useAuth();
  const mySkills = profile?.skills ?? [];

  const { data, error, loading } = useAsync(async () => {
    const sb = getSupabase();
    const [mine, open, incoming, shoutouts] = await Promise.all([
      sb.from('project_members').select('role, project:projects(id,title,status,skills,max_members, lead:profiles!projects_lead_id_fkey(id,name), project_members(count))').eq('user_id', user.id),
      sb.from('projects').select('*, lead:profiles!projects_lead_id_fkey(id,name), project_members(count)').in('status', ['recruiting', 'planning']).order('created_at', { ascending: false }).limit(30),
      sb.from('requests').select('id, type, message, created_at, from:profiles!requests_from_id_fkey(id,name), project:projects(id,title)').eq('to_id', user.id).eq('status', 'pending').order('created_at', { ascending: false }),
      sb.from('shoutouts').select('id,title,skills,urgency,author_id').eq('status', 'active').neq('author_id', user.id).order('created_at', { ascending: false }).limit(30),
    ]);
    for (const r of [mine, open, incoming, shoutouts]) if (r.error) throw r.error;
    const myIds = new Set(mine.data.map((m) => m.project.id));
    const recommended = open.data.filter((p) => !myIds.has(p.id))
      .map((p) => ({ p, m: skillMatch(mySkills, p.skills) })).sort((a, b) => b.m - a.m).slice(0, 3).map((x) => x.p);
    const matching = shoutouts.data.filter((s) => skillMatch(mySkills, s.skills) > 0).slice(0, 4);
    return { mine: mine.data, recommended, incoming: incoming.data, matching, shoutoutCount: shoutouts.data.length };
  }, [user.id, profile?.skills?.join('|')]);

  if (loading && !data) return <Container><Spinner /></Container>;

  return (
    <Container>
      <h1 className="text-3xl font-bold">Hi, {profile?.name?.split(' ')[0] ?? 'there'} 👋</h1>
      <p className="mt-1 text-gray-400">Here is what is happening on SkillSync.</p>
      <div className="mt-6"><ErrorBanner message={error} /></div>

      {profile && mySkills.length === 0 && (
        <div className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-400/40 bg-amber-500/10 px-4 py-3 text-sm text-amber-100">
          Add your skills to get personalised project and shoutout matches.
          <LinkBtn href="/profile" variant="secondary">Complete profile</LinkBtn>
        </div>
      )}

      {data && (
        <>
          <div className="mt-8 grid gap-4 sm:grid-cols-3">
            <Stat icon={FolderKanban} label="My projects" value={data.mine.length} href="/projects" />
            <Stat icon={Inbox} label="Pending requests" value={data.incoming.length} href="/requests" />
            <Stat icon={Megaphone} label="Open shoutouts" value={data.shoutoutCount} href="/shoutouts" />
          </div>

          <div className="mt-10 grid gap-8 lg:grid-cols-3">
            <section className="lg:col-span-2">
              <h2 className="mb-4 text-xl font-semibold">My projects</h2>
              {data.mine.length === 0 ? (
                <EmptyState title="You are not on any project yet" action={<LinkBtn href="/projects">Browse projects</LinkBtn>} />
              ) : (
                <div className="grid gap-4 sm:grid-cols-2">
                  {data.mine.map((m) => <ProjectCard key={m.project.id} project={m.project} mySkills={mySkills} />)}
                </div>
              )}

              <div className="mb-4 mt-10 flex items-center justify-between">
                <h2 className="text-xl font-semibold">Recommended for you</h2>
                <Link href="/projects" className="inline-flex items-center gap-1 text-sm text-indigo-300 hover:underline">All projects <ArrowRight className="h-4 w-4" /></Link>
              </div>
              {data.recommended.length === 0 ? <p className="text-sm text-gray-400">No open projects right now.</p> : (
                <div className="grid gap-4 sm:grid-cols-2">
                  {data.recommended.map((p) => <ProjectCard key={p.id} project={p} mySkills={mySkills} />)}
                </div>
              )}
            </section>

            <aside className="space-y-8">
              <section>
                <h2 className="mb-4 text-xl font-semibold">Needs your reply</h2>
                {data.incoming.length === 0 ? <p className="text-sm text-gray-400">Nothing waiting. 🎉</p> : (
                  <ul className="space-y-3">
                    {data.incoming.slice(0, 4).map((r) => (
                      <li key={r.id}>
                        <Link href="/requests"><Card className="p-4 text-sm transition-colors hover:border-indigo-400/60">
                          <p><strong>{r.from.name}</strong> {r.type === 'join' ? <>wants to join <em>{r.project?.title}</em></> : 'wants to collaborate'}</p>
                          <p className="mt-1 text-xs text-gray-500">{timeAgo(r.created_at)}</p>
                        </Card></Link>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
              <section>
                <h2 className="mb-4 text-xl font-semibold">Shoutouts for your skills</h2>
                {data.matching.length === 0 ? <p className="text-sm text-gray-400">No matching shoutouts at the moment.</p> : (
                  <ul className="space-y-3">
                    {data.matching.map((s) => (
                      <li key={s.id}><Link href="/shoutouts"><Card className="p-4 text-sm transition-colors hover:border-indigo-400/60">
                        <p className="font-medium">{s.title}</p>
                        <div className="mt-2"><SkillTags skills={s.skills} highlight={mySkills} max={4} /></div>
                      </Card></Link></li>
                    ))}
                  </ul>
                )}
              </section>
            </aside>
          </div>
        </>
      )}
    </Container>
  );
}
