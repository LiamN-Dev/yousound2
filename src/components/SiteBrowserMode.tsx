import React, { useCallback, useEffect, useId, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, ExternalLink, Globe, Lock, RefreshCw, Search, ShieldCheck, X } from 'lucide-react';

type SearchElement = { execute: (query: string) => void; clearAllResults?: () => void };

export const SiteBrowserMode: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const searchElementName = useId().replace(/:/g, '');
  const [cseId, setCseId] = useState('');
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [scriptReady, setScriptReady] = useState(false);
  const [noticeAccepted, setNoticeAccepted] = useState(false);
  const [error, setError] = useState('');
  const [pageUrl, setPageUrl] = useState('');
  const [pageTitle, setPageTitle] = useState('');
  const [pageHistory, setPageHistory] = useState<string[]>([]);
  const [historyIndex, setHistoryIndex] = useState(-1);
  const resultsRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetch('/api/site-browser/config', { credentials: 'same-origin', cache: 'no-store' })
      .then(async response => {
        const data = await response.json().catch(() => ({}));
        if (!response.ok || !data.success) throw new Error(data.error || 'Browser access has expired. Enter the current browser code in the main song search field.');
        if (!cancelled) setCseId(String(data.cseId || ''));
      })
      .catch((err: any) => { if (!cancelled) setError(err?.message || 'Could not open the browser.'); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    if (!cseId) return;
    const onReady = () => {
      const api = (window as any).google?.search?.cse?.element;
      if (!api) {
        setError('Google Search loaded without creating a search element. Check the Search Engine ID.');
        return;
      }
      if (!api.getElement(searchElementName) && resultsRef.current) api.go(resultsRef.current);
      setScriptReady(Boolean(api.getElement(searchElementName)));
    };
    const existing = document.querySelector<HTMLScriptElement>('script[data-yousound-cse="true"]');
    const currentApi = (window as any).google?.search?.cse?.element;
    if (currentApi) {
      if (!currentApi.getElement(searchElementName) && resultsRef.current) currentApi.go(resultsRef.current);
      setScriptReady(Boolean(currentApi.getElement(searchElementName)));
      return;
    }
    if (existing) {
      existing.addEventListener('load', onReady, { once: true });
      return () => existing.removeEventListener('load', onReady);
    }
    const script = document.createElement('script');
    script.async = true;
    script.dataset.yousoundCse = 'true';
    script.src = 'https://cse.google.com/cse.js?cx=' + encodeURIComponent(cseId);
    script.onload = onReady;
    script.onerror = () => setError('Google Search could not load. Check the Programmable Search Engine ID in Admin.');
    document.head.appendChild(script);
  }, [cseId, searchElementName]);

  const submitSearch = useCallback(async (event?: React.FormEvent) => {
    event?.preventDefault();
    const term = query.trim();
    if (!term || !noticeAccepted) return;
    setError('');
    try {
      const logged = await fetch('/api/site-browser/search', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query: term, consentAcknowledged: true }),
      });
      const logData = await logged.json().catch(() => ({}));
      if (!logged.ok || !logData.success) throw new Error(logData.error || 'The search was not recorded, so it was not submitted.');
      const searchElement = (window as any).google?.search?.cse?.element?.getElement(searchElementName) as SearchElement | null;
      if (!searchElement) throw new Error('Google Search is still loading. Refresh the browser and try again.');
      setPageUrl('');
      setPageTitle('');
      searchElement.execute(term);
    } catch (err: any) {
      setError(err?.message || 'The search could not be completed.');
    }
  }, [noticeAccepted, query]);

  const openPage = (url: string) => {
    try {
      const parsed = new URL(url);
      if (!['http:', 'https:'].includes(parsed.protocol)) return;
      const nextHistory = [...pageHistory.slice(0, historyIndex + 1), parsed.toString()];
      setPageHistory(nextHistory);
      setHistoryIndex(nextHistory.length - 1);
      setPageUrl(parsed.toString());
      setPageTitle(parsed.hostname);
    } catch {
      setError('That result did not contain a valid web address.');
    }
  };

  const handleResultClick = (event: React.MouseEvent<HTMLDivElement>) => {
    const target = event.target as HTMLElement;
    const link = target.closest('a[href]') as HTMLAnchorElement | null;
    if (!link) return;
    const href = link.href;
    if (!/^https?:\/\//i.test(href)) return;
    event.preventDefault();
    openPage(href);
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
      <section role="dialog" aria-modal="true" aria-label="YouSound Google Browser" className="flex h-full max-h-[980px] w-full max-w-[1500px] flex-col overflow-hidden rounded-3xl border border-white/10 bg-[#0c1422] text-white shadow-2xl">
        <header className="flex items-center justify-between border-b border-white/10 bg-[#101a2b] px-4 py-3">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-cyan-400/10 text-cyan-200"><Globe size={20}/></div>
            <div><div className="text-sm font-semibold">YouSound Browser</div><div className="text-[10px] text-slate-400">Google-powered search · inside YouSound</div></div>
          </div>
          <button type="button" onClick={onClose} aria-label="Close browser" className="rounded-xl p-2 text-slate-400 hover:bg-white/10 hover:text-white"><X size={20}/></button>
        </header>

        <div className="flex flex-wrap items-center gap-2 border-b border-white/10 bg-[#0a1220] p-3">
          <button type="button" onClick={goBack} disabled={historyIndex <= 0 && !pageUrl} className="rounded-lg border border-white/10 p-2 text-slate-300 hover:bg-white/10 disabled:opacity-30" aria-label="Go back"><ArrowLeft size={16}/></button>
          <button type="button" onClick={goForward} disabled={historyIndex < 0 || historyIndex >= pageHistory.length - 1} className="rounded-lg border border-white/10 p-2 text-slate-300 hover:bg-white/10 disabled:opacity-30" aria-label="Go forward"><ArrowRight size={16}/></button>
          <button type="button" onClick={() => { setPageUrl(''); setPageTitle(''); }} className="rounded-lg border border-white/10 p-2 text-slate-300 hover:bg-white/10" aria-label="Return to results"><RefreshCw size={16}/></button>
          <form onSubmit={submitSearch} className="flex min-w-[220px] flex-1 items-center gap-2 rounded-xl border border-white/10 bg-white/[.05] px-3">
            <Search size={15} className="shrink-0 text-slate-400"/>
            <input value={query} onChange={event => setQuery(event.target.value)} disabled={loading || !noticeAccepted} placeholder="Search Google…" className="h-11 min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-slate-500 disabled:opacity-40"/>
            <button type="submit" disabled={loading || !scriptReady || !noticeAccepted || !query.trim()} className="rounded-lg bg-cyan-500 px-3 py-2 text-xs font-bold text-slate-950 disabled:opacity-40">Search</button>
          </form>
          {pageUrl && <button type="button" onClick={() => window.open(pageUrl, '_blank', 'noopener,noreferrer')} className="flex items-center gap-2 rounded-lg border border-white/10 px-3 py-2 text-xs text-slate-300 hover:bg-white/10"><ExternalLink size={14}/>Open outside</button>}
        </div>

        <div className="border-b border-cyan-300/15 bg-cyan-950/40 px-4 py-3">
          <div className="flex items-start gap-2">
            <ShieldCheck size={17} className="mt-0.5 shrink-0 text-cyan-200"/>
            <div className="min-w-0 flex-1">
              <div className="text-xs font-semibold text-cyan-100">Administrator-monitored browser</div>
              <p className="mt-1 text-[11px] leading-5 text-slate-300">YouSound records every search term and timestamp with your account. Administrators can review this history. Page visits and passwords are not recorded by this feature. Do not enter passwords or sensitive information into searches.</p>
              <label className="mt-2 flex cursor-pointer items-center gap-2 text-[11px] text-slate-200">
                <input type="checkbox" checked={noticeAccepted} onChange={event => setNoticeAccepted(event.target.checked)} className="accent-cyan-400"/>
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
            <div className="border-b border-white/10 px-4 py-2 text-xs text-slate-400">{pageTitle} <span className="ml-2 text-[10px] text-slate-600">Some sites block in-app viewing.</span></div>
            <iframe title={pageTitle || 'Web page'} src={pageUrl} className="min-h-0 flex-1 bg-white" sandbox="allow-forms allow-scripts allow-popups allow-popups-to-escape-sandbox" referrerPolicy="no-referrer"/>
          </div>
        ) : (
          <div className="min-h-0 flex-1 overflow-y-auto bg-white p-3 text-slate-900" onClickCapture={handleResultClick}>
            {!noticeAccepted ? (
              <div className="mx-auto mt-12 max-w-lg rounded-2xl border border-slate-200 bg-slate-50 p-6 text-center text-sm text-slate-600">
                <Lock size={22} className="mx-auto mb-3 text-cyan-600"/>
                Acknowledge the administrator search-history notice above to enable Google search.
              </div>
            ) : !scriptReady ? (
              <div className="mx-auto mt-12 max-w-lg text-center text-sm text-slate-500">Loading Google Search…</div>
            ) : null}
            <div ref={resultsRef} className="gcse-searchresults-only" data-gname={searchElementName} data-safeSearch="active"></div>
          </div>
        )}

        <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-white/10 bg-[#101a2b] px-4 py-2 text-[10px] text-slate-500">
          <span>Searches are recorded for administrator review.</span>
          <span>Google results provided by Programmable Search Engine.</span>
        </footer>
      </section>
    </div>
  );
};
