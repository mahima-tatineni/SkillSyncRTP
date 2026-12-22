'use client';

import { useState } from 'react';
import toast from 'react-hot-toast';
import { ExternalLink, Plus, ThumbsUp, Trash2 } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { getSupabase } from '@/lib/supabase/client';
import { useAsync } from '@/lib/useAsync';
import { escapeFilter, parseSkills } from '@/lib/format';
import { RESOURCE_CATEGORIES } from '@/lib/constants';
import Modal from '@/components/Modal';
import { Badge, Btn, Card, Container, EmptyState, ErrorBanner, Field, Input, PageHeader, Select, SkillTags, Spinner, Textarea } from '@/components/common';

function NewResource({ open, onClose, onCreated }) {
  const { user } = useAuth();
  const blank = { title: '', url: '', description: '', category: 'article', tags: '' };
  const [f, setF] = useState(blank);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const set = (k) => (e) => setF((s) => ({ ...s, [k]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true); setError('');
    const { error } = await getSupabase().from('resources').insert({
      author_id: user.id, title: f.title.trim(), url: f.url.trim(), description: f.description.trim(),
      category: f.category, tags: parseSkills(f.tags),
    });
    setBusy(false);
    if (error) return setError(error.code === '23514' ? 'Please check the title and make sure the link starts with http:// or https://' : error.message);
    toast.success('Resource shared');
    setF(blank); onClose(); onCreated();
  };

  return (
    <Modal open={open} onClose={onClose} title="Share a resource">
      <form onSubmit={submit} className="space-y-4">
        <ErrorBanner message={error} />
        <Field label="Title" id="r-title"><Input id="r-title" required minLength={3} maxLength={120} value={f.title} onChange={set('title')} /></Field>
        <Field label="Link" id="r-url"><Input id="r-url" type="url" required placeholder="https://…" value={f.url} onChange={set('url')} /></Field>
        <Field label="Why is it useful?" id="r-desc"><Textarea id="r-desc" rows={3} maxLength={1000} value={f.description} onChange={set('description')} /></Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Type" id="r-cat"><Select id="r-cat" value={f.category} onChange={set('category')}>{RESOURCE_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}</Select></Field>
          <Field label="Tags" id="r-tags" hint="Comma separated"><Input id="r-tags" value={f.tags} onChange={set('tags')} /></Field>
        </div>
        <div className="flex justify-end gap-2"><Btn type="button" variant="ghost" onClick={onClose}>Cancel</Btn><Btn type="submit" loading={busy}>Share</Btn></div>
      </form>
    </Modal>
  );
}

export default function ResourcesPage() {
  const { user } = useAuth();
  const supabase = getSupabase();
  const [q, setQ] = useState('');
  const [category, setCategory] = useState('');
  const [showNew, setShowNew] = useState(false);

  const { data, error, loading, reload } = useAsync(async () => {
    let query = supabase.from('resources').select('*, author:profiles(id,name), votes:resource_votes(count)');
    const term = escapeFilter(q);
    if (term) query = query.or(`title.ilike.%${term}%,description.ilike.%${term}%`);
    if (category) query = query.eq('category', category);
    const [res, mine] = await Promise.all([
      query,
      supabase.from('resource_votes').select('resource_id').eq('user_id', user.id),
    ]);
    if (res.error) throw res.error;
    const voted = new Set((mine.data ?? []).map((v) => v.resource_id));
    return res.data
      .map((r) => ({ ...r, voteCount: r.votes?.[0]?.count ?? 0, voted: voted.has(r.id) }))
      .sort((a, b) => b.voteCount - a.voteCount || new Date(b.created_at) - new Date(a.created_at));
  }, [q, category, user.id]);

  const vote = async (r) => {
    const { error } = await supabase.rpc('toggle_resource_vote', { p_resource: r.id });
    if (error) toast.error(error.message); else reload();
  };
  const remove = async (r) => {
    if (!confirm('Delete this resource?')) return;
    const { error } = await supabase.from('resources').delete().eq('id', r.id);
    if (error) toast.error(error.message); else { toast.success('Deleted'); reload(); }
  };

  return (
    <Container className="max-w-4xl">
      <PageHeader title="Resources" subtitle="Courses, articles and tools recommended by students."
        action={<Btn onClick={() => setShowNew(true)}><Plus className="h-4 w-4" /> Share a resource</Btn>} />
      <div className="mb-6 flex flex-wrap gap-3">
        <Input aria-label="Search resources" className="min-w-60 flex-1" placeholder="Search resources…" value={q} onChange={(e) => setQ(e.target.value)} />
        <Select aria-label="Filter by type" className="w-auto capitalize" value={category} onChange={(e) => setCategory(e.target.value)}>
          <option value="">All types</option>
          {RESOURCE_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
        </Select>
      </div>
      <ErrorBanner message={error} />
      {loading && !data ? <Spinner /> : (data ?? []).length === 0 ? (
        <EmptyState title="No resources found" action={<Btn onClick={() => setShowNew(true)}>Share the first one</Btn>} />
      ) : (
        <ul className="space-y-4">
          {data.map((r) => (
            <li key={r.id}>
              <Card className="flex gap-4">
                <button onClick={() => vote(r)} aria-pressed={r.voted} aria-label={`${r.voted ? 'Remove upvote from' : 'Upvote'} ${r.title}`}
                  className={`flex h-16 w-14 shrink-0 flex-col items-center justify-center rounded-xl border text-sm ${r.voted ? 'border-indigo-400 bg-indigo-500/20 text-indigo-200' : 'border-gray-600 text-gray-300 hover:bg-gray-800'}`}>
                  <ThumbsUp className="h-4 w-4" /><span className="mt-1 font-semibold">{r.voteCount}</span>
                </button>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <a href={r.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 font-semibold hover:underline">
                      {r.title} <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                    <Badge className="border-gray-600 capitalize text-gray-300">{r.category}</Badge>
                  </div>
                  {r.description && <p className="mt-1 text-sm text-gray-300">{r.description}</p>}
                  <div className="mt-2 flex flex-wrap items-center gap-3">
                    <SkillTags skills={r.tags} />
                    <span className="text-xs text-gray-500">shared by {r.author.id === user.id ? 'you' : r.author.name}</span>
                  </div>
                </div>
                {r.author_id === user.id && (
                  <button onClick={() => remove(r)} aria-label="Delete resource" className="self-start rounded-lg p-2 text-gray-400 hover:bg-gray-800 hover:text-red-300"><Trash2 className="h-4 w-4" /></button>
                )}
              </Card>
            </li>
          ))}
        </ul>
      )}
      <NewResource open={showNew} onClose={() => setShowNew(false)} onCreated={reload} />
    </Container>
  );
}
