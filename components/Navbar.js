'use client';

import { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Menu, X } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useAuth } from '@/context/AuthContext';
import NotificationBell from '@/components/NotificationBell';

const memberLinks = [
  { name: 'Dashboard', href: '/dashboard' },
  { name: 'Projects', href: '/projects' },
  { name: 'People', href: '/people' },
  { name: 'Shoutouts', href: '/shoutouts' },
  { name: 'Resources', href: '/resources' },
  { name: 'Requests', href: '/requests' },
];
const publicLinks = [
  { name: 'Home', href: '/' },
  { name: 'About', href: '/about' },
  { name: 'Help', href: '/help' },
];

export const Logo = () => (
  <span className="flex items-center text-xl font-semibold">
    <span className="mr-1 bg-gradient-to-r from-[#9B99FE] to-[#2BC8B7] bg-clip-text text-transparent">Skill</span>
    <span>Sync</span>
  </span>
);

export default function Navbar() {
  const { user, profile, loading, signOut } = useAuth();
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const links = user ? memberLinks : publicLinks;

  const linkCls = (href) =>
    cn('rounded-lg px-3 py-2 text-sm transition-colors',
      pathname === href || (href !== '/' && pathname.startsWith(href))
        ? 'bg-gray-800 text-white' : 'text-gray-300 hover:bg-gray-800 hover:text-white');

  return (
    <nav className="fixed inset-x-0 top-0 z-30 border-b border-gray-800 bg-gray-900/80 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <Link href={user ? '/dashboard' : '/'} aria-label="SkillSync home"><Logo /></Link>

        <div className="hidden items-center gap-1 lg:flex">
          {links.map((l) => <Link key={l.href} href={l.href} className={linkCls(l.href)}>{l.name}</Link>)}
        </div>

        <div className="hidden items-center gap-2 lg:flex">
          {loading ? null : user ? (
            <>
              <NotificationBell />
              <Link href="/profile" className="rounded-lg px-3 py-2 text-sm text-gray-200 hover:bg-gray-800">
                {profile?.name?.split(' ')[0] || 'Profile'}
              </Link>
              <button onClick={signOut} className="rounded-lg border border-gray-600 px-3 py-2 text-sm text-gray-200 hover:bg-gray-800">Log out</button>
            </>
          ) : (
            <>
              <Link href="/login" className="rounded-lg px-3 py-2 text-sm text-gray-200 hover:bg-gray-800">Log in</Link>
              <Link href="/signup" className="rounded-lg bg-indigo-500 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-400">Sign up</Link>
            </>
          )}
        </div>

        <div className="flex items-center gap-1 lg:hidden">
          {user && <NotificationBell />}
          <button onClick={() => setOpen((o) => !o)} aria-label="Toggle menu" aria-expanded={open}
            className="rounded-lg p-2 text-gray-200 hover:bg-gray-800">
            {open ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
          </button>
        </div>
      </div>

      {open && (
        <div className="space-y-1 border-t border-gray-800 bg-gray-900 px-4 py-3 lg:hidden" onClick={() => setOpen(false)}>
          {links.map((l) => <Link key={l.href} href={l.href} className={cn('block', linkCls(l.href))}>{l.name}</Link>)}
          {user ? (
            <>
              <Link href="/profile" className={cn('block', linkCls('/profile'))}>My profile</Link>
              <button onClick={signOut} className="block w-full rounded-lg px-3 py-2 text-left text-sm text-gray-300 hover:bg-gray-800">Log out</button>
            </>
          ) : (
            <>
              <Link href="/login" className={cn('block', linkCls('/login'))}>Log in</Link>
              <Link href="/signup" className={cn('block', linkCls('/signup'))}>Sign up</Link>
            </>
          )}
        </div>
      )}
    </nav>
  );
}
