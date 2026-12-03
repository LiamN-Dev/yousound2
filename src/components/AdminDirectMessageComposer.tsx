import React, { useMemo, useState } from 'react';
import { Send } from 'lucide-react';
import { User } from '../types';

type SenderName = 'YouSound AI' | 'Alert Bot' | 'Appeal Bot';

export const AdminDirectMessageComposer: React.FC<{ users: User[] }> = ({ users }) => {
  const [uid, setUid] = useState('');
  const [senderName, setSenderName] = useState<SenderName>('YouSound AI');
  const [content, setContent] = useState('');
  const [feedback, setFeedback] = useState('');
  const [busy, setBusy] = useState(false);
  const eligibleUsers = useMemo(() => users.filter(user => user.role !== 'admin'), [users]);

  const send = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!uid || !content.trim() || busy) return;
    setBusy(true);
    setFeedback('');
    try {
      const response = await fetch('/api/admin/chat/send-as', {
        method: 'POST', credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ uid, senderName, content: content.trim() }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok || !data.success) throw new Error(data.error || 'Message could not be sent.');
      setContent('');
      setFeedback('Message sent. It will appear in the member’s YouSound AI conversation.');
    } catch (error: any) {
      setFeedback(error?.message || 'Message could not be sent.');
    } finally {
      setBusy(false);
    }
  };

  return <section className="mx-auto max-w-3xl space-y-4 rounded-2xl border border-white/10 bg-slate-950/70 p-5 text-white">
    <div><h2 className="text-lg font-bold">Direct member messages</h2><p className="mt-1 text-xs text-slate-400">Send a private message to one member using one of the three official identities. Messages are stored in the member’s chat history.</p></div>
    <form onSubmit={send} className="space-y-3">
      <label className="block text-xs font-semibold text-slate-300">Recipient
        <select value={uid} onChange={event => setUid(event.target.value)} className="mt-1 w-full rounded-xl border border-white/10 bg-slate-900 p-3 text-sm">
          <option value="">Choose a member…</option>
          {eligibleUsers.map(user => <option key={user.id} value={user.id}>@{user.username}{user.isLocked ? ' (locked)' : user.isSuspended ? ' (suspended)' : ''}</option>)}
        </select>
      </label>
      <label className="block text-xs font-semibold text-slate-300">Sender identity
        <select value={senderName} onChange={event => setSenderName(event.target.value as SenderName)} className="mt-1 w-full rounded-xl border border-white/10 bg-slate-900 p-3 text-sm">
          <option>YouSound AI</option><option>Alert Bot</option><option>Appeal Bot</option>
        </select>
      </label>
      {senderName === 'Appeal Bot' && <p className="text-xs text-amber-200">Appeal Bot messages can only be sent to locked or suspended accounts.</p>}
      <label className="block text-xs font-semibold text-slate-300">Message
        <textarea value={content} onChange={event => setContent(event.target.value)} maxLength={1900} rows={5} placeholder="Write the private message…" className="mt-1 w-full resize-y rounded-xl border border-white/10 bg-slate-900 p-3 text-sm" />
      </label>
      <button disabled={!uid || !content.trim() || busy} className="inline-flex items-center gap-2 rounded-xl bg-cyan-400 px-4 py-2.5 text-sm font-bold text-slate-950 disabled:opacity-40"><Send className="h-4 w-4"/>{busy ? 'Sending…' : 'Send private message'}</button>
    </form>
    {feedback && <p role="status" className="text-xs text-cyan-200">{feedback}</p>}
  </section>;
};
