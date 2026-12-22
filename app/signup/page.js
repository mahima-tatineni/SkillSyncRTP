'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import { Btn, Card, ErrorBanner, Field, Input } from '@/components/common';

export default function SignupPage() {
  const { signUp } = useAuth();
  const router = useRouter();
  const [form, setForm] = useState({ name: '', email: '', password: '', confirm: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [confirmSent, setConfirmSent] = useState(false);
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    if (form.password.length < 8) return setError('Password must be at least 8 characters.');
    if (form.password !== form.confirm) return setError('Passwords do not match.');
    setBusy(true);
    const res = await signUp(form.name.trim(), form.email.trim(), form.password);
    setBusy(false);
    if (res.error) return setError(res.error);
    if (res.needsConfirmation) return setConfirmSent(true);
    router.push('/profile?welcome=1');
    router.refresh();
  };

  return (
    <div className="flex min-h-[calc(100vh-4rem)] items-center justify-center px-4 py-10">
      <Card className="w-full max-w-md p-8">
        {confirmSent ? (
          <div className="text-center">
            <h1 className="text-2xl font-bold">Check your email</h1>
            <p className="mt-3 text-gray-300">We sent a confirmation link to <strong>{form.email}</strong>. Open it to activate your account, then log in.</p>
            <Link href="/login" className="mt-6 inline-block text-indigo-300 hover:underline">Back to log in</Link>
          </div>
        ) : (
          <>
            <h1 className="text-2xl font-bold">Create your account</h1>
            <p className="mt-1 text-sm text-gray-400">Join SkillSync and find your next teammate.</p>
            <form onSubmit={submit} className="mt-6 space-y-4">
              <ErrorBanner message={error} />
              <Field label="Full name" id="name"><Input id="name" required maxLength={100} autoComplete="name" value={form.name} onChange={set('name')} /></Field>
              <Field label="Email" id="email"><Input id="email" type="email" required autoComplete="email" value={form.email} onChange={set('email')} /></Field>
              <Field label="Password" id="password" hint="At least 8 characters."><Input id="password" type="password" required autoComplete="new-password" value={form.password} onChange={set('password')} /></Field>
              <Field label="Confirm password" id="confirm"><Input id="confirm" type="password" required autoComplete="new-password" value={form.confirm} onChange={set('confirm')} /></Field>
              <Btn type="submit" loading={busy} className="w-full">Sign up</Btn>
            </form>
            <p className="mt-6 text-center text-sm text-gray-400">
              Already have an account? <Link href="/login" className="text-indigo-300 hover:underline">Log in</Link>
            </p>
          </>
        )}
      </Card>
    </div>
  );
}
