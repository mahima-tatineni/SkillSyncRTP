'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { Bell } from 'lucide-react';
import { getSupabase } from '@/lib/supabase/client';
import { useAuth } from '@/context/AuthContext';
import { timeAgo } from '@/lib/format';

export default function NotificationBell() {
  const { user } = useAuth();
  const supabase = getSupabase();
  const [items, setItems] = useState([]);
  const [open, setOpen] = useState(false);
  const ref = useRef(null);

  const load = useCallback(async () => {
    if (!user) return;
    const { data } = await supabase.from('notifications').select('*')
      .order('created_at', { ascending: false }).limit(10);
    setItems(data || []);
  }, [supabase, user]);

  useEffect(() => {
    load();
    const t = setInterval(load, 30000);
    return () => clearInterval(t);
  }, [load]);

  useEffect(() => {
    const close = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, []);

  const unread = items.filter((n) => !n.read).length;

  const markAllRead = async () => {
    await supabase.from('notifications').update({ read: true }).eq('read', false);
    load();
  };

  return (
    <div className="relative" ref={ref}>
      <button onClick={() => { setOpen((o) => !o); if (!open) load(); }}
        aria-label={`Notifications${unread ? `, ${unread} unread` : ''}`}
        className="relative rounded-lg p-2 text-gray-300 hover:bg-gray-800">
        <Bell className="h-5 w-5" />
        {unread > 0 && (
          <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-bold text-white">
            {unread}
          </span>
        )}
      </button>
      {open && (
        <div className="absolute right-0 mt-2 w-80 overflow-hidden rounded-xl border border-gray-700 bg-gray-900 shadow-xl">
          <div className="flex items-center justify-between border-b border-gray-700 px-4 py-2">
            <span className="text-sm font-semibold text-white">Notifications</span>
            {unread > 0 && <button onClick={markAllRead} className="text-xs text-indigo-300 hover:underline">Mark all read</button>}
          </div>
          <ul className="max-h-80 overflow-y-auto">
            {items.length === 0 && <li className="px-4 py-6 text-center text-sm text-gray-400">You&apos;re all caught up.</li>}
            {items.map((n) => (
              <li key={n.id}>
                <Link href={n.link || '/dashboard'} onClick={() => setOpen(false)}
                  className={`block border-b border-gray-800 px-4 py-3 text-sm hover:bg-gray-800 ${n.read ? 'text-gray-400' : 'text-white'}`}>
                  <p>{n.title}</p>
                  <p className="mt-0.5 text-xs text-gray-500">{timeAgo(n.created_at)}</p>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
