'use client';

import { Suspense, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import toast from 'react-hot-toast';
import { useAuth } from '@/context/AuthContext';
import { parseSkills } from '@/lib/format';
import { Avatar, Btn, Card, Container, ErrorBanner, Field, Input, PageHeader, Textarea } from '@/components/common';

function ProfileForm() {
  const { profile, updateProfile } = useAuth();
  const welcome = useSearchParams().get('welcome');
  const [f, setF] = useState({
    name: profile?.name ?? '', college: profile?.college ?? '', degree: profile?.degree ?? '',
    year: profile?.year ?? '', bio: profile?.bio ?? '', skills: (profile?.skills ?? []).join(', '),
    github_url: profile?.github_url ?? '', linkedin_url: profile?.linkedin_url ?? '', availability: profile?.availability ?? '',
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const set = (k) => (e) => setF((s) => ({ ...s, [k]: e.target.value }));

  if (!profile) return <ErrorBanner message="Your profile could not be loaded. Please refresh the page." />;

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true); setError('');
    const { error } = await updateProfile({
      name: f.name.trim(), college: f.college.trim(), degree: f.degree.trim(),
      year: f.year === '' ? null : Number(f.year), bio: f.bio.trim(), skills: parseSkills(f.skills),
      github_url: f.github_url.trim(), linkedin_url: f.linkedin_url.trim(), availability: f.availability.trim(),
    });
    setBusy(false);
    if (error) return setError(error);
    toast.success('Profile saved');
  };

  return (
    <>
      {welcome && <div className="mb-6 rounded-lg border border-indigo-400/40 bg-indigo-500/10 px-4 py-3 text-sm text-indigo-100">Welcome to SkillSync! Add your skills and a short bio so others can find you.</div>}
      <Card>
        <div className="mb-6 flex items-center gap-4">
          <Avatar name={f.name || profile.name} className="h-14 w-14 text-lg" />
          <div><p className="font-semibold">{profile.name}</p><p className="text-sm text-gray-400">{profile.email}</p></div>
        </div>
        <form onSubmit={submit} className="space-y-4">
          <ErrorBanner message={error} />
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Full name" id="f-name"><Input id="f-name" required maxLength={100} value={f.name} onChange={set('name')} /></Field>
            <Field label="College / university" id="f-college"><Input id="f-college" value={f.college} onChange={set('college')} /></Field>
            <Field label="Degree / program" id="f-degree"><Input id="f-degree" value={f.degree} onChange={set('degree')} /></Field>
            <Field label="Year of study" id="f-year"><Input id="f-year" type="number" min={1} max={8} value={f.year} onChange={set('year')} /></Field>
          </div>
          <Field label="Bio" id="f-bio" hint="Up to 1000 characters."><Textarea id="f-bio" maxLength={1000} value={f.bio} onChange={set('bio')} /></Field>
          <Field label="Skills" id="f-skills" hint="Comma separated, e.g. React, Python, Figma"><Input id="f-skills" value={f.skills} onChange={set('skills')} /></Field>
          <Field label="Availability" id="f-avail"><Input id="f-avail" placeholder="e.g. Weekends, 8 hrs/week" value={f.availability} onChange={set('availability')} /></Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="GitHub URL" id="f-gh"><Input id="f-gh" type="url" placeholder="https://github.com/you" value={f.github_url} onChange={set('github_url')} /></Field>
            <Field label="LinkedIn URL" id="f-li"><Input id="f-li" type="url" placeholder="https://linkedin.com/in/you" value={f.linkedin_url} onChange={set('linkedin_url')} /></Field>
          </div>
          <div className="flex justify-end"><Btn type="submit" loading={busy}>Save profile</Btn></div>
        </form>
      </Card>
    </>
  );
}

export default function ProfilePage() {
  return (
    <Container className="max-w-3xl">
      <PageHeader title="My profile" subtitle="This is what other students see." />
      <Suspense fallback={null}><ProfileForm /></Suspense>
    </Container>
  );
}
