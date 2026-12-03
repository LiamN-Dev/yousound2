import React, { useCallback, useEffect, useState } from 'react';
import { ArrowLeft, ArrowRight, ExternalLink, Globe, Lock, RefreshCw, Search, ShieldCheck, X } from 'lucide-react';

type BraveResult = {
  title: string;
  url: string;
  description: string;
  age?: string;
  hostname?: string;
};

export const SiteBrowserMode: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [searching, setSearching] = useState(false);
  const [noticeAccepted, setNoticeAccepted] = useState(false);
  const [error, setError] = useState('');
  const [results, setResults] = useState<BraveResult[]>([]);
  const [moreResultsAvailable, setMoreResultsAvailable] = useState(false);
  const [pageOffset, setPageOffset] = useState(0);
  const [activeQuery, setActiveQuery] = useState('');
  const [pageUrl, setPageUrl] = useState('');
  const [pageTitle, setPageTitle] = useState('');
  const [pageHistory, setPageHistory] = useState<string[]>([]);
  const [historyIndex, setHistoryIndex] = useState(-1);

  useEffect(() => {
    let cancelled = false;
    fetch('/api/site-browser/config', { credentials: 'same-origin', cache: 'no-store' })
      .then(async response => {
        const data = await response.json().catch(() => ({}));
        if (!response.ok || !data.success) throw new Error(data.error || 'Browser access has expired. Enter the current browser code in the main song search field.');
      })
      .catch((err: any) => { if (!cancelled) setError(err?.message || 'Could not open the browser.'); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, []);

  const runSearch = useCallback(async (term: string, offset = 0) => {
    if (!term.trim() || !noticeAccepted || searching) return;
    setSearching(true);
    setError('');
    try {
      const response = await fetch('/api/site-browser/search', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query: term.trim(), offset, consentAcknowledged: true }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok || !data.success) throw new Error(data.error || 'Brave Search could not complete this search.');
      const found = Array.isArray(data.results) ? data.results as BraveResult[] : [];
      setResults(current => offset === 0 ? found : [...current, ...found.filter(result => !current.some(existing => existing.url === result.url))]);
      setPageOffset(offset);
      setMoreResultsAvailable(Boolean(data.moreResultsAvailable));
      setActiveQuery(term.trim());
      setPageUrl('');
      setPageTitle('');
    } catch (err: any) {
      setError(err?.message || 'The search could not be completed.');
    } finally {
      setSearching(false);
    }
  }, [noticeAccepted, searching]);

  const submitSearch = (event?: React.FormEvent) => {
    event?.preventDefault();
    setResults([]);
    setPageOffset(0);
    void runSearch(query, 0);
  };

  const loadMore = () => {
    if (!searching && moreResultsAvailable && activeQuery) void runSearch(activeQuery, pageOffset + 1);
  };

  const openPage = (url: string, title: string) => {
    try {
      const parsed = new URL(url);
      if (!['http:', 'https:'].includes(parsed.protocol)) return;
      const nextHistory = [...pageHistory.slice(0, historyIndex + 1), parsed.toString()];
      setPageHistory(nextHistory);
      setHistoryIndex(nextHistory.length - 1);
      setPageUrl(parsed.toString());
      setPageTitle(title || parsed.hostname);
    } catch {
      setError('That result did not contain a valid web address.');
    }
  };

  const goBack = () => {
    if (historyIndex <= 0) { setPageUrl(''); setPageTitle(''); return; }
    const nextIndex = historyIndex - 1;
    setHistoryIndex(nextIndex);
    setPageUrl(pageHistory[nextIndex]);
    try { setPageTitle(new URL(pageHistory[nextIndex]).hostname); } catch { setPageTitle(''); }
  };

  const goForward = () => {
    if (historyIndex < 0 || historyIndex >= pageHistory.length - 1) return;
    const nextIndex = historyIndex + 1;
    setHistoryIndex(nextIndex);
    setPageUrl(pageHistory[nextIndex]);
    try { setPageTitle(new URL(pageHistory[nextIndex]).hostname); } catch { setPageTitle(''); }
  };

  return (
    <div className="fixed inset-0 z-[120] flex items-center justify-center bg-[#050914]/95 p-2 backdrop-blur-xl sm:p-5">
      <section role="dialog" aria-modal="true" aria-label="YouSound Brave Browser" className="flex h-full max-h-[980px] w-full max-w-[1500px] flex-col overflow-hidden rounded-3xl border border-white/10 bg-[#0c1422] text-white shadow-2xl">
        <header className="flex items-center justify-between border-b border-white/10 bg-[#101a2b] px-4 py-3">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-orange-400/10 text-orange-200"><Globe size={20}/></div>
            <div><div className="text-sm font-semibold">YouSound Browser</div><div className="text-[10px] text-slate-400">Brave Search · inside YouSound</div></div>
          </div>
          <button type="button" onClick={onClose} aria-label="Close browser" className="rounded-xl p-2 text-slate-400 hover:bg-white/10 hover:text-white"><X size={20}/></button>
        </header>

        <div className="flex flex-wrap items-center gap-2 border-b border-white/10 bg-[#0a1220] p-3">
          <button type="button" onClick={goBack} disabled={historyIndex <= 0 && !pageUrl} className="rounded-lg border border-white/10 p-2 text-slate-300 hover:bg-white/10 disabled:opacity-30" aria-label="Go back"><ArrowLeft size={16}/></button>
          <button type="button" onClick={goForward} disabled={historyIndex < 0 || historyIndex >= pageHistory.length - 1} className="rounded-lg border border-white/10 p-2 text-slate-300 hover:bg-white/10 disabled:opacity-30" aria-label="Go forward"><ArrowRight size={16}/></button>
          <button type="button" onClick={() => { setPageUrl(''); setPageTitle(''); }} className="rounded-lg border border-white/10 p-2 text-slate-300 hover:bg-white/10" aria-label="Return to results"><RefreshCw size={16}/></button>
          <form onSubmit={submitSearch} className="flex min-w-[220px] flex-1 items-center gap-2 rounded-xl border border-white/10 bg-white/[.05] px-3">
            <Search size={15} className="shrink-0 text-slate-400"/>
            <input value={query} onChange={event => setQuery(event.target.value)} disabled={loading || searching || !noticeAccepted} placeholder="Search the web with Brave…" className="h-11 min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-slate-500 disabled:opacity-40"/>
            <button type="submit" disabled={loading || searching || !noticeAccepted || !query.trim()} className="rounded-lg bg-orange-400 px-3 py-2 text-xs font-bold text-slate-950 disabled:opacity-40">{searching ? 'Searching…' : 'Search'}</button>
          </form>
          {pageUrl && <button type="button" onClick={() => window.open(pageUrl, '_blank', 'noopener,noreferrer')} className="flex items-center gap-2 rounded-lg border border-white/10 px-3 py-2 text-xs text-slate-300 hover:bg-white/10"><ExternalLink size={14}/>Open outside</button>}
        </div>

        <div className="border-b border-orange-300/15 bg-orange-950/25 px-4 py-3">
          <div className="flex items-start gap-2">
            <ShieldCheck size={17} className="mt-0.5 shrink-0 text-orange-200"/>
            <div className="min-w-0 flex-1">
              <div className="text-xs font-semibold text-orange-100">Administrator-monitored browser</div>
              <p className="mt-1 text-[11px] leading-5 text-slate-300">YouSound records each search term and timestamp with your account. Administrators can review this history. Page visits and passwords are not recorded by this feature. Brave SafeSearch is set to strict. Do not enter passwords or sensitive information into searches.</p>
              <label className="mt-2 flex cursor-pointer items-center gap-2 text-[11px] text-slate-200">
                <input type="checkbox" checked={noticeAccepted} onChange={event => setNoticeAccepted(event.target.checked)} className="accent-orange-400"/>
                I understand that my searches are visible to YouSound administrators.
              </label>
            </div>
          </div>
        </div>

        {error && <div role="alert" className="border-b border-rose-400/20 bg-rose-500/10 px-4 py-2 text-xs text-rose-200">{error}</div>}
        {loading ? (
          <div className="flex flex-1 items-center justify-center text-sm text-slate-400">Checking browser access…</div>
        ) : pageUrl ? (
          <div className="flex min-h-0 flex-1 flex-col">
            <div className="flex items-center justify-between gap-3 border-b border-white/10 px-4 py-2 text-xs text-slate-400">
              <span className="truncate">{pageTitle} <span className="ml-2 text-[10px] text-slate-600">Some websites block in-app viewing.</span></span>
              <button type="button" onClick={() => window.open(pageUrl, '_blank', 'noopener,noreferrer')} className="shrink-0 text-orange-200 hover:text-orange-100"><ExternalLink size={14}/></button>
            </div>
            <iframe title={pageTitle || 'Web page'} src={pageUrl} className="min-h-0 flex-1 bg-white" sandbox="allow-forms allow-scripts allow-popups allow-popups-to-escape-sandbox" referrerPolicy="no-referrer"/>
          </div>
        ) : (
          <div className="min-h-0 flex-1 overflow-y-auto bg-white p-3 text-slate-900">
            {!noticeAccepted ? (
              <div className="mx-auto mt-12 max-w-lg rounded-2xl border border-slate-200 bg-slate-50 p-6 text-center text-sm text-slate-600">
                <Lock size={22} className="mx-auto mb-3 text-orange-500"/>
                Acknowledge the administrator search-history notice above to enable search.
              </div>
            ) : !results.length && !searching ? (
              <div className="mx-auto mt-12 max-w-xl text-center">
                <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-orange-50 text-orange-600"><Globe size={25}/></div>
                <h2 className="mt-4 text-lg font-semibold text-slate-800">Search the web</h2>
                <p className="mt-1 text-sm text-slate-500">Results are provided by Brave Search. Your searches are logged for administrator review.</p>
              </div>
            ) : null}
            {results.length > 0 && (
              <div className="mx-auto max-w-4xl space-y-4 py-2">
                <div className="border-b border-slate-200 pb-3 text-xs text-slate-500">{results.length} results loaded for <span className="font-semibold text-slate-700">{activeQuery}</span></div>
                {results.map((result,index) => (
                  <article key={result.url + index} className="border-b border-slate-100 pb-4">
                    <div className="mb-1 truncate text-[11px] text-slate-500">{result.hostname || (() => { try { return new URL(result.url).hostname; } catch { return ''; } })()}{result.age ? ' · ' + result.age : ''}</div>
                    <button type="button" onClick={() => openPage(result.url,result.title)} className="text-left text-lg font-medium leading-6 text-blue-800 hover:underline">{result.title}</button>
                    <p className="mt-1 break-words text-sm leading-6 text-slate-700">{result.description}</p>
                    <a href={result.url} target="_blank" rel="noopener noreferrer" className="mt-1 inline-block break-all text-[11px] text-green-800 hover:underline">{result.url}</a>
                  </article>
                ))}
                {moreResultsAvailable && <div className="flex justify-center py-3"><button type="button" onClick={loadMore} disabled={searching} className="rounded-xl bg-orange-500 px-5 py-3 text-xs font-bold text-white disabled:opacity-40">{searching ? 'Loading…' : 'Load more results'}</button></div>}
              </div>
            )}
            {searching && <div className="mx-auto flex items-center justify-center gap-2 py-8 text-sm text-slate-500"><RefreshCw size={15} className="animate-spin"/>Searching Brave…</div>}
            {!searching && results.length === 0 && error && <div className="mx-auto mt-8 max-w-xl rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">{error}</div>}
          </div>
        )}

        <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-white/10 bg-[#101a2b] px-4 py-2 text-[10px] text-slate-500">
          <span>Searches are recorded for administrator review.</span>
          <span>Search results provided by Brave Search.</span>
        </footer>
      </section>
    </div>
  );
};
