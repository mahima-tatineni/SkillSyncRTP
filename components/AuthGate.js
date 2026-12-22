'use client';

import { usePathname } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import { PUBLIC_PATHS } from '@/lib/constants';
import { Spinner } from '@/components/common';

/** Holds back page content until the session is known, so private pages can rely on `user`. */
export default function AuthGate({ children }) {
  const { user, loading } = useAuth();
  const pathname = usePathname();
  if (loading) return <Spinner />;
  if (!user && !PUBLIC_PATHS.includes(pathname)) return null; // middleware redirects to /login
  return children;
}
