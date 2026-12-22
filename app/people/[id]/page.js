'use client';

import { use, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Github, Linkedin } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { getSupabase } from '@/lib/supabase/client';
import { useAsync } from '@/lib/useAsync';
import { PROJECT_STATUS } from '@/lib/constants';
import RequestModal from '@/components/RequestModal';
import { Avatar, Badge, Btn, Card, Container, EmptyState, ErrorBanner, SkillTags, Spinner } from '@/components/common';
import { Q } from '@/lib/queries';

export default function PersonPage({ params }) {
  const { id } = use(params);
  const { user, profile: me } = useAuth();
  const router = useRouter();
  const [open, setOpen] = useState(false);

  useEffect(() => { if (id === user.id) router.replace('/profile'); }, [id, user.id, router]);

  const { data, error, loading } = useAsync(async () => {
    const sb = getSupabase();
    const [p, projects, shoutouts] = await Promise.all([
      sb.from('profiles').select('*').eq('id', id).maybeSingle(),
      sb.from('project_members').select(Q.personProjects).eq('user_id', id),
      sb.from('shoutouts').select('id,title').eq('author_id', id).eq('status', 'active').order('created_at', { ascending: false }).limit(5),
    ]);
    if (p.error) throw p.error;
    return { person: p.data, projects: projects.data ?? [], shoutouts: shoutouts.data ?? [] };
  }, [id]);

  if (loading && !data) return <Container><Spinner /></Container>;
  if (error) return <Container><ErrorBanner message={error} /></Container>;
  if (!data?.person) return <Container><EmptyState title="Person not found" /></Container>;
  const { person, projects, shoutouts } = data;

  return (
    <Container className="max-w-4xl">
      <Link href="/people" className="text-sm text-gray-400 hover:text-white">← All people</Link>
      <Card className="mt-4">
        <div className="flex flex-wrap items-start gap-4">
          <Avatar name={person.name} className="h-16 w-16 text-xl" />
          <div className="min-w-0 flex-1">
            <h1 className="text-2xl font-bold">{person.name}</h1>
            <p className="text-sm text-gray-400">{[person.degree, person.year && `Year ${person.year}`, person.college].filter(Boolean).join(' · ')}</p>
            {person.availability && <p className="mt-1 text-sm text-gray-400">Availability: {person.availability}</p>}
          </div>
          <Btn onClick={() => setOpen(true)}>Collaborate</Btn>
        </div>
        <p className="mt-5 whitespace-pre-line text-gray-200">{person.bio || 'This person has not written a bio yet.'}</p>
        <div className="mt-5"><SkillTags skills={person.skills} highlight={me?.skills} max={40} /></div>
        <div className="mt-5 flex gap-4 text-sm">
          {person.github_url && <a className="inline-flex items-center gap-1 text-indigo-300 hover:underline" href={person.github_url} target="_blank" rel="noopener noreferrer"><Github className="h-4 w-4" /> GitHub</a>}
          {person.linkedin_url && <a className="inline-flex items-center gap-1 text-indigo-300 hover:underline" href={person.linkedin_url} target="_blank" rel="noopener noreferrer"><Linkedin className="h-4 w-4" /> LinkedIn</a>}
        </div>
      </Card>

      <div className="mt-6 grid gap-6 md:grid-cols-2">
        <Card>
          <h2 className="mb-3 font-semibold">Projects</h2>
          {projects.length === 0 ? <p className="text-sm text-gray-400">No projects yet.</p> : (
            <ul className="space-y-2">
              {projects.map((m) => (
                <li key={m.project.id} className="flex items-center justify-between gap-2">
                  <Link href={`/projects/${m.project.id}`} className="hover:underline">{m.project.title}</Link>
                  <Badge className={PROJECT_STATUS[m.project.status].cls}>{m.role === 'lead' ? 'Lead' : PROJECT_STATUS[m.project.status].label}</Badge>
                </li>
              ))}
            </ul>
          )}
        </Card>
        <Card>
          <h2 className="mb-3 font-semibold">Active shoutouts</h2>
          {shoutouts.length === 0 ? <p className="text-sm text-gray-400">None right now.</p> : (
            <ul className="space-y-2">{shoutouts.map((s) => <li key={s.id}><Link href="/shoutouts" className="hover:underline">{s.title}</Link></li>)}</ul>
          )}
        </Card>
      </div>
      <RequestModal open={open} onClose={() => setOpen(false)} type="collab" toId={person.id}
        title={`Collaborate with ${person.name}`} placeholder="What would you like to work on together?" />
    </Container>
  );
}
