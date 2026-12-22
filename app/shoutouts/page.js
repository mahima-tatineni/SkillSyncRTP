'use client';

import { useState } from 'react';
import Link from 'next/link';
import toast from 'react-hot-toast';
import { Megaphone, Plus } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { getSupabase } from '@/lib/supabase/client';
import { useAsync } from '@/lib/useAsync';
import { formatDate, parseSkills, skillMatch, timeAgo } from '@/lib/format';
import { SHOUTOUT_CATEGORIES, URGENCY } from '@/lib/constants';
import RequestModal from '@/components/RequestModal';
import Modal from '@/components/Modal';
import { Badge, Btn, Card, Container, EmptyState, ErrorBanner, Field, Input, PageHeader, Select, SkillTags, Spinner, Textarea } from '@/components/common';
import { Q } from '@/lib/queries';

function NewShoutout({ open, onClose, onCreated }) {
  const { user } = useAuth();
  const blank = { title: '', description: '', skills: '', category: 'academic', urgency: 'medium', deadline: '' };
  const [f, setF] = useState(blank);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const set = (k) => (e) => setF((s) => ({ ...s, [k]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true); setError('');
    const { error } = await getSupabase().from('shoutouts').insert({
      author_id: user.id, title: f.title.trim(), description: f.description.trim(),
      skills: parseSkills(f.skills), category: f.category, urgency: f.urgency, deadline: f.deadline || null,
    });
    setBusy(false);
    if (error) return setError(error.message);
    toast.success('Shoutout posted');
    setF(blank); onClose(); onCreated();
  };

  return (
    <Modal open={open} onClose={onClose} title="Post a skill shoutout">
      <form onSubmit={submit} className="space-y-4">
        <ErrorBanner message={error} />
        <Field label="Title" id="s-title"><Input id="s-title" required minLength={3} maxLength={120} value={f.title} onChange={set('title')} placeholder="Need a UI designer for a hackathon" /></Field>
        <Field label="Details" id="s-desc"><Textarea id="s-desc" required minLength={10} maxLength={2000} value={f.description} onChange={set('description')} /></Field>
        <Field label="Skills you need" id="s-skills" hint="Comma separated"><Input id="s-skills" value={f.skills} onChange={set('skills')} /></Field>
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Type" id="s-cat"><Select id="s-cat" value={f.category} onChange={set('category')}>{SHOUTOUT_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}</Select></Field>
          <Field label="Urgency" id="s-urg"><Select id="s-urg" value={f.urgency} onChange={set('urgency')}>{Object.entries(URGENCY).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}</Select></Field>
          <Field label="Deadline" id="s-dl"><Input id="s-dl" type="date" value={f.deadline} onChange={set('deadline')} /></Field>
        </div>
        <div className="flex justify-end gap-2"><Btn type="button" variant="ghost" onClick={onClose}>Cancel</Btn><Btn type="submit" loading={busy}>Post</Btn></div>
      </form>
    </Modal>
  );
}

export default function ShoutoutsPage() {
  const { user, profile } = useAuth();
  const supabase = getSupabase();
  const [showNew, setShowNew] = useState(false);
  const [helpFor, setHelpFor] = useState(null);
  const [filter, setFilter] = useState('active'); // active | mine | closed

  const { data, error, loading, reload } = useAsync(async () => {
    const { data, error } = await supabase.from('shoutouts')
      .select(Q.shoutoutList).order('created_at', { ascending: false });
    if (error) throw error;
    return data;
  }, []);

  const rows = (data ?? []).filter((s) =>
    filter === 'mine' ? s.author_id === user.id : filter === 'closed' ? s.status === 'closed' : s.status === 'active')
    .map((s) => ({ s, m: skillMatch(profile?.skills, s.skills) }))
    .sort((a, b) => b.m - a.m).map((x) => x.s);

  const setStatus = async (s, status) => {
    const { error } = await supabase.from('shoutouts').update({ status }).eq('id', s.id);
    if (error) toast.error(error.message); else reload();
  };
  const remove = async (s) => {
    if (!confirm('Delete this shoutout?')) return;
    const { error } = await supabase.from('shoutouts').delete().eq('id', s.id);
    if (error) toast.error(error.message); else { toast.success('Deleted'); reload(); }
  };

  return (
    <Container className="max-w-4xl">
      <PageHeader title="Skill shoutouts" subtitle="Ask the community for the skill you are missing."
        action={<Btn onClick={() => setShowNew(true)}><Plus className="h-4 w-4" /> New shoutout</Btn>} />
      <div role="tablist" className="mb-6 inline-flex rounded-lg border border-gray-700 p-1">
        {[['active', 'Active'], ['mine', 'Mine'], ['closed', 'Closed']].map(([k, label]) => (
          <button key={k} role="tab" aria-selected={filter === k} onClick={() => setFilter(k)}
            className={`rounded-md px-4 py-1.5 text-sm ${filter === k ? 'bg-indigo-500 text-white' : 'text-gray-300 hover:bg-gray-800'}`}>{label}</button>
        ))}
      </div>
      <ErrorBanner message={error} />
      {loading && !data ? <Spinner /> : rows.length === 0 ? (
        <EmptyState title="No shoutouts here" hint="Post one to find the help you need." action={<Btn onClick={() => setShowNew(true)}>Post a shoutout</Btn>} />
      ) : (
        <ul className="space-y-4">
          {rows.map((s) => {
            const mine = s.author_id === user.id;
            return (
              <li key={s.id}>
                <Card>
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="flex items-start gap-3">
                      <Megaphone className="mt-1 h-5 w-5 shrink-0 text-indigo-300" />
                      <div>
                        <h3 className="font-semibold">{s.title}</h3>
                        <p className="text-xs text-gray-400">
                          by {mine ? 'you' : <Link href={`/people/${s.author.id}`} className="hover:underline">{s.author.name}</Link>} · {timeAgo(s.created_at)}
                          {s.deadline && <> · due {formatDate(s.deadline)}</>}
                        </p>
                      </div>
                    </div>
                    <div className="flex gap-2">
                      <Badge className={URGENCY[s.urgency].cls}>{URGENCY[s.urgency].label}</Badge>
                      <Badge className="border-gray-600 capitalize text-gray-300">{s.category}</Badge>
                    </div>
                  </div>
                  <p className="mt-3 whitespace-pre-line text-sm text-gray-200">{s.description}</p>
                  <div className="mt-3"><SkillTags skills={s.skills} highlight={profile?.skills} /></div>
                  <div className="mt-4 flex flex-wrap justify-end gap-2">
                    {mine ? (
                      <>
                        {s.status === 'active'
                          ? <Btn variant="secondary" onClick={() => setStatus(s, 'closed')}>Mark as closed</Btn>
                          : <Btn variant="secondary" onClick={() => setStatus(s, 'active')}>Reopen</Btn>}
                        <Btn variant="danger" onClick={() => remove(s)}>Delete</Btn>
                      </>
                    ) : s.status === 'active' ? (
                      <Btn onClick={() => setHelpFor(s)}>I can help</Btn>
                    ) : <Badge className="border-gray-600 text-gray-400">Closed</Badge>}
                  </div>
                </Card>
              </li>
            );
          })}
        </ul>
      )}
      <NewShoutout open={showNew} onClose={() => setShowNew(false)} onCreated={reload} />
      <RequestModal open={!!helpFor} onClose={() => setHelpFor(null)} type="collab" toId={helpFor?.author_id}
        title={`Help with “${helpFor?.title ?? ''}”`} placeholder="Say which skills you can offer and when you're free…" />
    </Container>
  );
}
