import React, { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, ExternalLink, Globe, RefreshCw, Save, ShieldCheck, Trash2 } from 'lucide-react';

type EligibleUser = { id: string; username: string };
type SearchHistoryEntry = { uid: string; username: string; query: string; searchedAt: string };

async function requestJson(url: string, init?: RequestInit) {
  const response = await fetch(url, { credentials: 'same-origin', cache: 'no-store', ...init });
  const data = await response.json().catch(() => ({}));
  if (!response.ok || !data.success) throw new Error(data.error || 'The browser settings request failed.');
  return data;
}

export const SiteBrowserAdmin: React.FC = () => {
  const [configured, setConfigured] = useState(false);
  const [braveConfigured, setBraveConfigured] = useState(false);
  const [code, setCode] = useState('');
  const [recipients, setRecipients] = useState<string[]>([]);
  const [users, setUsers] = useState<EligibleUser[]>([]);
  const [history, setHistory] = useState<SearchHistoryEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState('');
  const [error, setError] = useState('');

  const loadSettings = useCallback(async () => {
    const data = await requestJson('/api/admin/site-browser/settings');
    setConfigured(Boolean(data.configured));
    setBraveConfigured(Boolean(data.braveConfigured));
    setRecipients(Array.isArray(data.recipientUids) ? data.recipientUids : []);
    setUsers(Array.isArray(data.eligibleUsers) ? data.eligibleUsers : []);
  }, []);

  const loadHistory = useCallback(async () => {
    setHistoryLoading(true);
    try {
      const data = await requestJson('/api/admin/site-browser/history');
      setHistory(Array.isArray(data.records) ? data.records : []);
      setError('');
    } catch (err: any) {
      setError(err?.message || 'Could not load browser search history.');
    } finally {
      setHistoryLoading(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        await loadSettings();
        if (!cancelled) await loadHistory();
      } catch (err: any) {
        if (!cancelled) setError(err?.message || 'Could not load browser settings.');
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [loadSettings, loadHistory]);

  const toggleRecipient = (uid: string) => {
    setRecipients(current => current.includes(uid) ? current.filter(item => item !== uid) : [...current, uid]);
  };

  const save = async (event: React.FormEvent) => {
    event.preventDefault();
    setSaving(true);
    setFeedback('');
    setError('');
    try {
      const data = await requestJson('/api/admin/site-browser/settings', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: code.trim(), recipientUids: recipients }),
      });
      setConfigured(Boolean(data.configured));
      setBraveConfigured(Boolean(data.braveConfigured));
      setCode('');
      setFeedback(data.codeChanged
        ? 'Browser code changed. ' + Number(data.notifiedRecipients || 0) + ' of ' + Number(data.selectedRecipients || 0) + ' selected users and ' + Number(data.notifiedAdmins || 0) + ' administrators received private YouSound AI messages. Previous browser grants are now invalid.'
        : 'Brave Search status refreshed and recipient permissions saved.');
    } catch (err: any) {
      setError(err?.message || 'Could not save browser settings.');
    } finally {
      setSaving(false);
    }
  };

  const removeCode = async () => {
    if (!window.confirm('Remove the browser access code? Everyone will lose access until a new code is set.')) return;
    setSaving(true);
    setFeedback('');
    setError('');
    try {
      const data = await requestJson('/api/admin/site-browser/code', { method: 'DELETE' });
      setConfigured(false);
      setCode('');
      setFeedback('Browser access disabled. ' + Number(data.notifiedRecipients || 0) + ' selected users and ' + Number(data.notifiedAdmins || 0) + ' administrators were notified.');
    } catch (err: any) {
      setError(err?.message || 'Could not remove the browser code.');
    } finally {
      setSaving(false);
    }
  };

  const formatDate = (value: string) => {
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? '—' : date.toLocaleString();
  };

  return (
    <section className="mx-auto max-w-6xl space-y-5 animate-in fade-in">
      <div className="rounded-3xl border border-cyan-300/20 bg-gradient-to-br from-[#102435] via-[#111b2e] to-[#111827] p-6 text-white shadow-xl sm:p-8">
        <div className="flex items-center gap-3"><div className="flex h-11 w-11 items-center justify-center rounded-2xl border border-cyan-300/20 bg-cyan-400/10 text-cyan-100"><Globe size={20}/></div><div><div className="text-[10px] font-bold uppercase tracking-[.2em] text-cyan-200/70">Admin configuration</div><h2 className="text-xl font-semibold">YouSound Brave Browser</h2></div></div>
        <p className="mt-4 max-w-3xl text-sm leading-6 text-slate-300">This opens a Brave-powered web search interface inside YouSound. Members enter its access code in the normal song-search field. YouSound records each submitted search term and timestamp for administrator review, after the member acknowledges the notice in the browser.</p>
        <div className="mt-5 rounded-2xl border border-white/10 bg-black/20 p-4 text-xs text-slate-300">Browser access: <span className={configured ? 'font-semibold text-emerald-300' : 'font-semibold text-amber-200'}>{loading ? 'Checking…' : configured ? 'Code configured' : 'No code configured'}</span></div>
        <form onSubmit={save} className="mt-5 space-y-4">
          <div className="rounded-2xl border border-white/10 bg-black/20 p-4">
            <div className="flex items-center gap-2 text-xs font-semibold text-white">
              {braveConfigured ? <CheckCircle2 size={15} className="text-emerald-300"/> : <ShieldCheck size={15} className="text-amber-200"/>}
              Brave Search API
              <span className={braveConfigured ? 'ml-auto text-emerald-300' : 'ml-auto text-amber-200'}>{loading ? 'Checking…' : braveConfigured ? 'API key configured' : 'API key missing'}</span>
            </div>
            <p className="mt-2 text-[11px] leading-5 text-slate-400">The API key is read only by the YouSound server. Never paste it into this page or commit it to GitHub. Add it as the <code className="rounded bg-white/10 px-1.5 py-0.5 text-cyan-100">BRAVE_SEARCH_API_KEY</code> environment variable on the Render web service.</p>
            <a className="mt-2 inline-flex items-center gap-1 text-[11px] text-cyan-200 underline" href="https://api-dashboard.search.brave.com/" target="_blank" rel="noreferrer">Open Brave Search API dashboard <ExternalLink size={11}/></a>
          </div>
          <div>
            <label htmlFor="site-browser-code" className="mb-1 block text-xs font-semibold text-slate-200">New browser access code</label>
            <input id="site-browser-code" type="password" autoComplete="new-password" value={code} onChange={event => setCode(event.target.value)} placeholder="Leave empty to keep the existing code" className="w-full rounded-xl border border-white/15 bg-black/25 px-4 py-3 text-sm text-white outline-none placeholder:text-slate-500 focus:border-cyan-300/60"/>
            <p className="mt-1 text-[10px] text-slate-500">Changing this code immediately invalidates every previously activated browser session.</p>
          </div>
          <div className="rounded-2xl border border-white/10 bg-black/20 p-4">
            <div className="flex items-center gap-2 text-xs font-semibold text-white"><ShieldCheck size={15} className="text-cyan-200"/>Users who receive code updates</div>
            <p className="mt-1 text-[10px] leading-4 text-slate-500">The new code is sent privately through YouSound AI to these active, approved member accounts and all active administrators.</p>
            <div className="mt-3 grid max-h-60 grid-cols-1 gap-1 overflow-y-auto sm:grid-cols-2">
              {users.map(user => <label key={user.id} className="flex cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5 text-xs text-slate-200 hover:bg-white/[.04]"><input type="checkbox" checked={recipients.includes(user.id)} onChange={() => toggleRecipient(user.id)} className="accent-cyan-400"/><span>{user.username}</span></label>)}
              {!users.length && <p className="text-xs text-slate-500">No eligible member accounts.</p>}
            </div>
            <p className="mt-2 text-[10px] text-slate-500">{recipients.length} selected</p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <button type="submit" disabled={saving || loading} className="flex items-center gap-2 rounded-xl bg-cyan-500 px-5 py-3 text-xs font-bold text-slate-950 hover:bg-cyan-400 disabled:opacity-40"><Save size={14}/>{saving ? 'Saving…' : 'Save browser settings'}</button>
            <button type="button" disabled={saving || !configured} onClick={() => void removeCode()} className="flex items-center gap-2 rounded-xl border border-rose-300/20 bg-rose-500/10 px-4 py-3 text-xs font-semibold text-rose-200 hover:bg-rose-500/20 disabled:opacity-40"><Trash2 size={14}/>Remove access code</button>
          </div>
        </form>
        {feedback && <p role="status" className="mt-4 text-xs text-cyan-100">{feedback}</p>}
        {error && <p role="alert" className="mt-4 rounded-xl border border-rose-400/20 bg-rose-500/10 p-3 text-xs text-rose-200">{error}</p>}
      </div>

      <div className="rounded-3xl border border-white/10 bg-[#111827] p-5 text-white shadow-lg sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div><div className="text-[10px] font-bold uppercase tracking-[.2em] text-cyan-300/70">Administrator review</div><h3 className="mt-1 text-lg font-semibold">Brave Browser search history</h3><p className="mt-1 text-xs leading-5 text-slate-400">Search terms and timestamps are visible here. Only submitted search queries are recorded; page clicks and passwords are not collected by this feature. Records older than 90 days are removed and the history is capped at 1,000 records.</p></div>
          <button type="button" onClick={() => void loadHistory()} disabled={historyLoading} className="flex items-center gap-2 rounded-xl border border-white/10 bg-white/[.05] px-3 py-2 text-xs font-semibold text-slate-200 hover:bg-white/10 disabled:opacity-50"><RefreshCw size={14} className={historyLoading ? 'animate-spin' : ''}/>Refresh</button>
        </div>
        {error && <p role="alert" className="mt-3 text-xs text-rose-200">{error}</p>}
        {loading ? <p className="mt-4 text-xs text-slate-500">Loading settings…</p> : !history.length ? <div className="mt-4 rounded-2xl border border-dashed border-white/10 p-6 text-center text-xs text-slate-500">No browser searches have been recorded yet.</div> : (
          <div className="mt-4 overflow-x-auto rounded-2xl border border-white/10">
            <table className="w-full min-w-[760px] border-collapse text-left text-xs">
              <thead className="bg-white/[.045] text-[10px] uppercase tracking-wider text-slate-500"><tr><th className="px-3 py-3">Date / time</th><th className="px-3 py-3">Account</th><th className="px-3 py-3">Account ID</th><th className="px-3 py-3">Search query</th></tr></thead>
              <tbody className="divide-y divide-white/[.06]">{history.map((entry,index) => <tr key={entry.uid + entry.searchedAt + index} className="hover:bg-white/[.025]"><td className="whitespace-nowrap px-3 py-3 text-slate-400">{formatDate(entry.searchedAt)}</td><td className="px-3 py-3 font-semibold text-slate-100">{entry.username}</td><td className="px-3 py-3 font-mono text-[10px] text-slate-500">{entry.uid}</td><td className="px-3 py-3 text-slate-200">{entry.query}</td></tr>)}</tbody>
            </table>
          </div>
        )}
      </div>
    </section>
  );
};
