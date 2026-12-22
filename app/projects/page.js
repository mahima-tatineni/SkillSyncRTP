'use client';

import { useState } from 'react';
import { Plus, Search } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { getSupabase } from '@/lib/supabase/client';
import { useAsync } from '@/lib/useAsync';
import { escapeFilter, skillMatch } from '@/lib/format';
import { PROJECT_STATUS } from '@/lib/constants';
import ProjectCard from '@/components/ProjectCard';
import { Container, EmptyState, ErrorBanner, Input, LinkBtn, PageHeader, Select, Spinner } from '@/components/common';

export default function ProjectsPage() {
  const { profile } = useAuth();
  const [q, setQ] = useState('');
  const [status, setStatus] = useState('');
  const [mine, setMine] = useState(false);
  const mySkills = profile?.skills ?? [];

  const { data, error, loading } = useAsync(async () => {
    let query = getSupabase()
      .from('projects')
      .select('*, lead:profiles!projects_lead_id_fkey(id,name), project_members(count)')
      .order('created_at', { ascending: false });
    const term = escapeFilter(q);
    if (term) query = query.or(`title.ilike.%${term}%,description.ilike.%${term}%`);
    if (status) query = query.eq('status', status);
    const { data, error } = await query;
    if (error) throw error;
    return data;
  }, [q, status]);

  let projects = data ?? [];
  if (mine) {
    projects = projects
      .map((p) => ({ p, m: skillMatch(mySkills, p.skills) }))
      .filter((x) => x.m > 0).sort((a, b) => b.m - a.m).map((x) => x.p);
  }

  return (
    <Container>
      <PageHeader title="Projects" subtitle="Find a team to join, or start your own."
        action={<LinkBtn href="/projects/new"><Plus className="h-4 w-4" /> New project</LinkBtn>} />
      <div className="mb-6 flex flex-wrap items-center gap-3">
        <div className="relative min-w-60 flex-1">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-gray-500" />
          <Input aria-label="Search projects" placeholder="Search projects…" className="pl-9" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <Select aria-label="Filter by status" className="w-auto" value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="">All statuses</option>
          {Object.entries(PROJECT_STATUS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
        </Select>
        <label className="flex items-center gap-2 text-sm text-gray-300">
          <input type="checkbox" checked={mine} onChange={(e) => setMine(e.target.checked)} /> Matches my skills
        </label>
      </div>
      <ErrorBanner message={error} />
      {loading && !data ? <Spinner /> : projects.length === 0 ? (
        <EmptyState title="No projects found" hint="Try a different search, or start the first one."
          action={<LinkBtn href="/projects/new">Create a project</LinkBtn>} />
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {projects.map((p) => <ProjectCard key={p.id} project={p} mySkills={mySkills} />)}
        </div>
      )}
    </Container>
  );
}
