'use client';

import { useState } from 'react';
import Link from 'next/link';
import toast from 'react-hot-toast';
import { Check, X } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { getSupabase } from '@/lib/supabase/client';
import { useAsync } from '@/lib/useAsync';
import { timeAgo } from '@/lib/format';
import { Avatar, Badge, Btn, Card, Container, EmptyState, ErrorBanner, PageHeader, Spinner } from '@/components/common';

const STATUS_CLS = {
  pending: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
  accepted: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
  rejected: 'bg-red-500/15 text-red-300 border-red-500/30',
  cancelled: 'bg-gray-500/20 text-gray-300 border-gray-500/30',
};

export default function RequestsPage() {
  const { user } = useAuth();
  const supabase = getSupabase();
  const [tab, setTab] = useState('incoming');
  const [busyId, setBusyId] = useState(null);

  const { data, error, loading, reload } = useAsync(async () => {
    const { data, error } = await supabase.from('requests')
      .select('*, from:profiles!requests_from_id_fkey(id,name), to:profiles!requests_to_id_fkey(id,name), project:projects(id,title)')
      .order('created_at', { ascending: false });
    if (error) throw error;
    return data;
  }, []);

  const act = async (id, fn, msg) => {
    setBusyId(id);
    const { error } = await fn();
    setBusyId(null);
    if (error) toast.error(error.message); else toast.success(msg);
    reload();
  };

  const rows = (data ?? []).filter((r) => (tab === 'incoming' ? r.to_id === user.id : r.from_id === user.id));
  const pendingIn = (data ?? []).filter((r) => r.to_id === user.id && r.status === 'pending').length;

  return (
    <Container className="max-w-3xl">
      <PageHeader title="Requests" subtitle="Join requests and collaboration invites." />
      <div role="tablist" className="mb-6 inline-flex rounded-lg border border-gray-700 p-1">
        {[['incoming', `Incoming${pendingIn ? ` (${pendingIn})` : ''}`], ['outgoing', 'Outgoing']].map(([k, label]) => (
          <button key={k} role="tab" aria-selected={tab === k} onClick={() => setTab(k)}
            className={`rounded-md px-4 py-1.5 text-sm ${tab === k ? 'bg-indigo-500 text-white' : 'text-gray-300 hover:bg-gray-800'}`}>{label}</button>
        ))}
      </div>
      <ErrorBanner message={error} />
      {loading && !data ? <Spinner /> : rows.length === 0 ? (
        <EmptyState title={tab === 'incoming' ? 'No incoming requests' : 'You have not sent any requests'}
          hint={tab === 'outgoing' ? 'Browse projects or people to get started.' : undefined} />
      ) : (
        <ul className="space-y-4">
          {rows.map((r) => {
            const other = tab === 'incoming' ? r.from : r.to;
            return (
              <li key={r.id}>
                <Card>
                  <div className="flex items-start gap-3">
                    <Avatar name={other.name} />
                    <div className="min-w-0 flex-1">
                      <p className="text-sm">
                        <Link href={`/people/${other.id}`} className="font-semibold hover:underline">{other.name}</Link>{' '}
                        <span className="text-gray-400">
                          {r.type === 'join'
                            ? <>{tab === 'incoming' ? 'wants to join' : 'asked to join'} <Link href={`/projects/${r.project?.id}`} className="text-indigo-300 hover:underline">{r.project?.title}</Link></>
                            : tab === 'incoming' ? 'wants to collaborate with you' : 'collaboration request'}
                        </span>
                      </p>
                      {r.message && <p className="mt-2 rounded-lg bg-gray-900 p-3 text-sm text-gray-200">{r.message}</p>}
                      <p className="mt-2 text-xs text-gray-500">{timeAgo(r.created_at)}</p>
                    </div>
                    <Badge className={STATUS_CLS[r.status]}>{r.status}</Badge>
                  </div>
                  {r.status === 'pending' && (
                    <div className="mt-4 flex justify-end gap-2">
                      {tab === 'incoming' ? (
                        <>
                          <Btn variant="secondary" loading={busyId === r.id} onClick={() => act(r.id, () => supabase.rpc('respond_to_request', { p_id: r.id, p_status: 'rejected' }), 'Request declined')}><X className="h-4 w-4" /> Decline</Btn>
                          <Btn loading={busyId === r.id} onClick={() => act(r.id, () => supabase.rpc('respond_to_request', { p_id: r.id, p_status: 'accepted' }), 'Request accepted')}><Check className="h-4 w-4" /> Accept</Btn>
                        </>
                      ) : (
                        <Btn variant="secondary" loading={busyId === r.id} onClick={() => act(r.id, () => supabase.rpc('cancel_request', { p_id: r.id }), 'Request cancelled')}>Cancel request</Btn>
                      )}
                    </div>
                  )}
                </Card>
              </li>
            );
          })}
        </ul>
      )}
    </Container>
  );
}
