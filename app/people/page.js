'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Search } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { getSupabase } from '@/lib/supabase/client';
import { useAsync } from '@/lib/useAsync';
import { escapeFilter, parseSkills, skillMatch } from '@/lib/format';
import RequestModal from '@/components/RequestModal';
import { Avatar, Btn, Card, Container, EmptyState, ErrorBanner, Input, PageHeader, SkillTags, Spinner } from '@/components/common';

export default function PeoplePage() {
  const { user, profile } = useAuth();
  const [q, setQ] = useState('');
  const [skills, setSkills] = useState('');
  const [target, setTarget] = useState(null);
  const wanted = parseSkills(skills);

  const { data, error, loading } = useAsync(async () => {
    let query = getSupabase().from('profiles').select('id,name,bio,college,degree,year,skills,availability')
      .neq('id', user.id).order('name');
    const term = escapeFilter(q);
    if (term) query = query.or(`name.ilike.%${term}%,bio.ilike.%${term}%,college.ilike.%${term}%`);
    if (wanted.length) query = query.overlaps('skills', wanted);
    const { data, error } = await query.limit(100);
    if (error) throw error;
    return data;
  }, [q, skills, user.id]);

  // People whose skills overlap with mine / the search come first.
  const ref = wanted.length ? wanted : profile?.skills ?? [];
  const people = [...(data ?? [])].sort((a, b) => skillMatch(b.skills, ref) - skillMatch(a.skills, ref));

  return (
    <Container>
      <PageHeader title="People" subtitle="Find students with the skills your project needs." />
      <div className="mb-6 grid gap-3 sm:grid-cols-2">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-gray-500" />
          <Input aria-label="Search people" placeholder="Search name, bio, college…" className="pl-9" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <Input aria-label="Filter by skills" placeholder="Filter by skills, e.g. React, Python" value={skills} onChange={(e) => setSkills(e.target.value)} />
      </div>
      <ErrorBanner message={error} />
      {loading && !data ? <Spinner /> : people.length === 0 ? (
        <EmptyState title="Nobody matches that search" hint="Try fewer filters." />
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {people.map((p) => (
            <Card key={p.id} className="flex flex-col">
              <div className="flex items-center gap-3">
                <Avatar name={p.name} />
                <div className="min-w-0">
                  <Link href={`/people/${p.id}`} className="font-semibold hover:underline">{p.name}</Link>
                  <p className="truncate text-xs text-gray-400">{[p.degree, p.year && `Year ${p.year}`, p.college].filter(Boolean).join(' · ')}</p>
                </div>
              </div>
              <p className="mt-3 line-clamp-2 flex-1 text-sm text-gray-300">{p.bio || 'No bio yet.'}</p>
              <div className="mt-3"><SkillTags skills={p.skills} highlight={ref} /></div>
              <Btn variant="secondary" className="mt-4" onClick={() => setTarget(p)}>Collaborate</Btn>
            </Card>
          ))}
        </div>
      )}
      <RequestModal open={!!target} onClose={() => setTarget(null)} type="collab" toId={target?.id}
        title={`Collaborate with ${target?.name ?? ''}`} placeholder="What would you like to work on together?" />
    </Container>
  );
}
