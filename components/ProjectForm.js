'use client';

import { useState } from 'react';
import { Btn, ErrorBanner, Field, Input, Select, Textarea } from '@/components/common';
import { PROJECT_STATUS } from '@/lib/constants';
import { parseSkills } from '@/lib/format';

export default function ProjectForm({ initial, submitLabel, onSubmit, onCancel }) {
  const [f, setF] = useState({
    title: initial?.title ?? '',
    description: initial?.description ?? '',
    skills: (initial?.skills ?? []).join(', '),
    status: initial?.status ?? 'recruiting',
    max_members: initial?.max_members ?? 5,
  });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setF((s) => ({ ...s, [k]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true); setError('');
    const err = await onSubmit({
      title: f.title.trim(), description: f.description.trim(),
      skills: parseSkills(f.skills), status: f.status, max_members: Number(f.max_members),
    });
    if (err) setError(err);
    setBusy(false);
  };

  return (
    <form onSubmit={submit} className="space-y-4">
      <ErrorBanner message={error} />
      <Field label="Title" id="p-title"><Input id="p-title" required minLength={3} maxLength={120} value={f.title} onChange={set('title')} /></Field>
      <Field label="Description" id="p-desc" hint="What are you building and why? (10+ characters)">
        <Textarea id="p-desc" required minLength={10} maxLength={4000} rows={5} value={f.description} onChange={set('description')} />
      </Field>
      <Field label="Skills needed" id="p-skills" hint="Comma separated, e.g. React, Python, Figma">
        <Input id="p-skills" value={f.skills} onChange={set('skills')} />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Status" id="p-status">
          <Select id="p-status" value={f.status} onChange={set('status')}>
            {Object.entries(PROJECT_STATUS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
          </Select>
        </Field>
        <Field label="Team size (max)" id="p-max"><Input id="p-max" type="number" min={1} max={50} required value={f.max_members} onChange={set('max_members')} /></Field>
      </div>
      <div className="flex justify-end gap-2">
        {onCancel && <Btn type="button" variant="ghost" onClick={onCancel}>Cancel</Btn>}
        <Btn type="submit" loading={busy}>{submitLabel}</Btn>
      </div>
    </form>
  );
}
