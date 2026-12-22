'use client';

import { use, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import toast from 'react-hot-toast';
import { Pencil, Trash2, UserMinus, UserPlus } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { getSupabase } from '@/lib/supabase/client';
import { useAsync } from '@/lib/useAsync';
import { PROJECT_STATUS } from '@/lib/constants';
import { formatDate } from '@/lib/format';
import ProjectForm from '@/components/ProjectForm';
import RequestModal from '@/components/RequestModal';
import { Avatar, Badge, Btn, Card, Container, EmptyState, ErrorBanner, SkillTags, Spinner } from '@/components/common';

export default function ProjectDetail({ params }) {
  const { id } = use(params);
  const { user, profile } = useAuth();
  const router = useRouter();
  const supabase = getSupabase();
  const [editing, setEditing] = useState(false);
  const [joinOpen, setJoinOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  const { data, error, loading, reload } = useAsync(async () => {
    const [p, pending, incoming] = await Promise.all([
      supabase.from('projects')
        .select('*, lead:profiles!projects_lead_id_fkey(id,name), project_members(role, joined_at, user:profiles(id,name,skills))')
        .eq('id', id).maybeSingle(),
      supabase.from('requests').select('id').eq('project_id', id).eq('type', 'join').eq('status', 'pending').eq('from_id', user.id),
      supabase.from('requests').select('id', { count: 'exact', head: true }).eq('project_id', id).eq('status', 'pending').eq('to_id', user.id),
    ]);
    if (p.error) throw p.error;
    return { project: p.data, myPending: pending.data?.[0] ?? null, incomingCount: incoming.count ?? 0 };
  }, [id, user?.id]);

  if (loading && !data) return <Container><Spinner /></Container>;
  if (error) return <Container><ErrorBanner message={error} /></Container>;
  if (!data?.project) return <Container><EmptyState title="Project not found" action={<Link className="text-indigo-300 underline" href="/projects">Back to projects</Link>} /></Container>;

  const { project, myPending, incomingCount } = data;
  const members = [...project.project_members].sort((a, b) => (a.role === 'lead' ? -1 : b.role === 'lead' ? 1 : 0));
  const isLead = project.lead_id === user.id;
  const isMember = members.some((m) => m.user.id === user.id);
  const full = members.length >= project.max_members;
  const st = PROJECT_STATUS[project.status];

  const run = async (fn, okMsg) => {
    setBusy(true);
    const { error } = await fn();
    setBusy(false);
    if (error) return toast.error(error.message);
    if (okMsg) toast.success(okMsg);
    return true;
  };

  const save = async (values) => {
    const { error } = await supabase.from('projects').update(values).eq('id', id);
    if (error) return error.message;
    setEditing(false); toast.success('Project updated'); reload();
  };
  const remove = async () => {
    if (!confirm('Delete this project permanently?')) return;
    if (await run(() => supabase.from('projects').delete().eq('id', id), 'Project deleted')) router.push('/projects');
  };
  const leave = async () => {
    if (!confirm('Leave this project?')) return;
    if (await run(() => supabase.from('project_members').delete().eq('project_id', id).eq('user_id', user.id), 'You left the project')) reload();
  };
  const removeMember = async (m) => {
    if (!confirm(`Remove ${m.user.name} from the project?`)) return;
    if (await run(() => supabase.from('project_members').delete().eq('project_id', id).eq('user_id', m.user.id), 'Member removed')) reload();
  };
  const cancelPending = async () => {
    if (await run(() => supabase.rpc('cancel_request', { p_id: myPending.id }), 'Request cancelled')) reload();
  };

  return (
    <Container>
      <Link href="/projects" className="text-sm text-gray-400 hover:text-white">← All projects</Link>
      <div className="mt-4 grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <Card>
            {editing ? (
              <ProjectForm initial={project} submitLabel="Save changes" onSubmit={save} onCancel={() => setEditing(false)} />
            ) : (
              <>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <h1 className="text-2xl font-bold">{project.title}</h1>
                  <Badge className={st.cls}>{st.label}</Badge>
                </div>
                <p className="mt-1 text-sm text-gray-400">
                  Led by <Link href={`/people/${project.lead.id}`} className="text-indigo-300 hover:underline">{project.lead.name}</Link> · created {formatDate(project.created_at)}
                </p>
                <p className="mt-5 whitespace-pre-line text-gray-200">{project.description}</p>
                <h2 className="mb-2 mt-6 text-sm font-semibold uppercase tracking-wide text-gray-400">Skills needed</h2>
                <SkillTags skills={project.skills} highlight={profile?.skills} max={30} />
                {project.skills.length === 0 && <p className="text-sm text-gray-500">None listed.</p>}
              </>
            )}
          </Card>

          <Card>
            <h2 className="mb-4 font-semibold">Team ({members.length}/{project.max_members})</h2>
            <ul className="space-y-3">
              {members.map((m) => (
                <li key={m.user.id} className="flex items-center gap-3">
                  <Avatar name={m.user.name} />
                  <div className="min-w-0 flex-1">
                    <Link href={m.user.id === user.id ? '/profile' : `/people/${m.user.id}`} className="font-medium hover:underline">{m.user.name}</Link>
                    <p className="truncate text-xs text-gray-400">{m.user.skills.slice(0, 4).join(' · ')}</p>
                  </div>
                  {m.role === 'lead' && <Badge className="border-indigo-400/40 bg-indigo-500/15 text-indigo-200">Lead</Badge>}
                  {isLead && m.role !== 'lead' && (
                    <button aria-label={`Remove ${m.user.name}`} onClick={() => removeMember(m)} className="rounded-lg p-2 text-gray-400 hover:bg-gray-800 hover:text-red-300"><UserMinus className="h-4 w-4" /></button>
                  )}
                </li>
              ))}
            </ul>
          </Card>
        </div>

        <aside className="space-y-4">
          <Card>
            {isLead ? (
              <div className="space-y-2">
                <p className="text-sm text-gray-300">You lead this project.</p>
                {incomingCount > 0 && (
                  <Link href="/requests" className="block rounded-lg bg-indigo-500/15 px-3 py-2 text-sm text-indigo-200 hover:bg-indigo-500/25">
                    {incomingCount} pending request{incomingCount > 1 ? 's' : ''} →
                  </Link>
                )}
                {!editing && <Btn variant="secondary" className="w-full" onClick={() => setEditing(true)}><Pencil className="h-4 w-4" /> Edit project</Btn>}
                <Btn variant="danger" className="w-full" loading={busy} onClick={remove}><Trash2 className="h-4 w-4" /> Delete project</Btn>
              </div>
            ) : isMember ? (
              <div className="space-y-2">
                <p className="text-sm text-gray-300">You are on this team.</p>
                <Btn variant="secondary" className="w-full" loading={busy} onClick={leave}>Leave project</Btn>
              </div>
            ) : myPending ? (
              <div className="space-y-2">
                <p className="text-sm text-amber-200">Your request is pending.</p>
                <Btn variant="secondary" className="w-full" loading={busy} onClick={cancelPending}>Cancel request</Btn>
              </div>
            ) : project.status === 'completed' ? (
              <p className="text-sm text-gray-400">This project is completed.</p>
            ) : full ? (
              <p className="text-sm text-gray-400">This team is full.</p>
            ) : (
              <Btn className="w-full" onClick={() => setJoinOpen(true)}><UserPlus className="h-4 w-4" /> Request to join</Btn>
            )}
          </Card>
        </aside>
      </div>
      <RequestModal open={joinOpen} onClose={() => setJoinOpen(false)} type="join" projectId={id}
        title={`Join “${project.title}”`} placeholder="Tell the lead what you can contribute…" onSent={reload} />
    </Container>
  );
}
