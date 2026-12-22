'use client';

import { useState } from 'react';
import toast from 'react-hot-toast';
import Modal from '@/components/Modal';
import { Btn, ErrorBanner, Field, Textarea } from '@/components/common';
import { getSupabase } from '@/lib/supabase/client';

/**
 * Sends a join request (type="join", projectId) or a collaboration request (type="collab", toId)
 * through the `send_request` SQL function, which enforces all the rules server-side.
 */
export default function RequestModal({ open, onClose, type, toId, projectId, title, placeholder, onSent }) {
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const send = async (e) => {
    e.preventDefault();
    setBusy(true); setError('');
    const { error } = await getSupabase().rpc('send_request', {
      p_type: type, p_to: toId ?? null, p_project: projectId ?? null, p_message: message.trim(),
    });
    setBusy(false);
    if (error) return setError(error.message);
    toast.success('Request sent!');
    setMessage('');
    onClose();
    onSent?.();
  };

  return (
    <Modal open={open} onClose={onClose} title={title}>
      <form onSubmit={send} className="space-y-4">
        <ErrorBanner message={error} />
        <Field label="Message" id="req-message" hint="Introduce yourself and say how you can help.">
          <Textarea id="req-message" required minLength={5} maxLength={1000} value={message}
            onChange={(e) => setMessage(e.target.value)} placeholder={placeholder} />
        </Field>
        <div className="flex justify-end gap-2">
          <Btn type="button" variant="ghost" onClick={onClose}>Cancel</Btn>
          <Btn type="submit" loading={busy}>Send request</Btn>
        </div>
      </form>
    </Modal>
  );
}
