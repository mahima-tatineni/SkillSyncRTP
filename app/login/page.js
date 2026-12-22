'use client';

import { Suspense, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import { Btn, Card, ErrorBanner, Field, Input } from '@/components/common';

function LoginForm() {
  const { signIn } = useAuth();
  const router = useRouter();
  const params = useSearchParams();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState(
    params.get('error') === 'confirmation_failed' ? 'That confirmation link is invalid or expired. Please sign in or sign up again.' : ''
  );
  const [busy, setBusy] = useState(false);

  const redirect = params.get('redirect');
  const dest = redirect && redirect.startsWith('/') && !redirect.startsWith('//') ? redirect : '/dashboard';

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true); setError('');
    const { error } = await signIn(email.trim(), password);
    if (error) { setError(error); setBusy(false); return; }
    router.push(dest);
    router.refresh();
  };

  return (
    <Card className="w-full max-w-md p-8">
      <h1 className="text-2xl font-bold">Welcome back</h1>
      <p className="mt-1 text-sm text-gray-400">Log in to continue to SkillSync.</p>
      <form onSubmit={submit} className="mt-6 space-y-4">
        <ErrorBanner message={error} />
        <Field label="Email" id="email">
          <Input id="email" type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
        </Field>
        <Field label="Password" id="password">
          <Input id="password" type="password" required autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
        </Field>
        <Btn type="submit" loading={busy} className="w-full">Log in</Btn>
      </form>
      <p className="mt-6 text-center text-sm text-gray-400">
        New here? <Link href="/signup" className="text-indigo-300 hover:underline">Create an account</Link>
      </p>
      <p className="mt-3 rounded-lg bg-gray-900 p-3 text-xs text-gray-400">
        Demo account: <code className="text-gray-200">aarav@skillsync.demo</code> / <code className="text-gray-200">Password123!</code>
      </p>
    </Card>
  );
}

export default function LoginPage() {
  return (
    <div className="flex min-h-[calc(100vh-4rem)] items-center justify-center px-4 py-10">
      <Suspense fallback={null}><LoginForm /></Suspense>
    </div>
  );
}
