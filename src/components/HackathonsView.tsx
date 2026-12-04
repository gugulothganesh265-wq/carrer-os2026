import { useCallback, useDeferredValue, useMemo, useState } from 'react';
import { Bookmark, CheckCircle2, ExternalLink, Loader2, RefreshCw, Search, Trophy } from 'lucide-react';
import type { HackathonItem, StudentWorkspace } from '../types';
import { ErrorBanner, SuccessBanner, WarningBanner } from './common/StatusBanner';

interface HackathonsViewProps {
  workspace: StudentWorkspace;
  onAction: (id: string, action: 'bookmark' | 'apply') => Promise<void>;
  onRefresh: () => Promise<{ source: 'live' | 'sample'; warning?: string }>;
}

const DOMAIN_FILTERS = ['All', 'AI/ML', 'Web/Full-Stack', 'FinTech', 'Open Innovation'] as const;

export function HackathonsView({ workspace, onAction, onRefresh }: HackathonsViewProps) {
  const [search, setSearch] = useState('');
  const [modeFilter, setModeFilter] = useState<'All' | 'Online' | 'Offline' | 'Hybrid' | 'Saved'>('All');
  const [domainFilter, setDomainFilter] = useState<(typeof DOMAIN_FILTERS)[number]>('All');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [warning, setWarning] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const deferredSearch = useDeferredValue(search);

  const normalizeMode = useCallback((mode: string): 'Online' | 'Offline' | 'Hybrid' => {
    if (mode === 'Online') return 'Online';
    if (mode === 'Hybrid') return 'Hybrid';
    return 'Offline';
  }, []);

  const handleAction = useCallback(
    async (hack: HackathonItem, action: 'bookmark' | 'apply') => {
      setError(null);
      setNotice(null);
      setBusyId(hack.id);
      try {
        await onAction(hack.id, action);
        if (action === 'bookmark') {
          setNotice(
            !hack.bookmarked
              ? `Bookmarked "${hack.title}" — deadline synced to Dashboard Smart Notifications.`
              : `Removed bookmark for "${hack.title}".`
          );
        } else {
          setNotice(
            !hack.applied
              ? `Marked "${hack.title}" as Registered — Career Readiness Score and Arena Ready badge updated.`
              : `Updated registration status for "${hack.title}".`
          );
        }
      } catch (err) {
        setError((err as Error).message || 'Could not update hackathon status.');
      } finally {
        setBusyId(null);
      }
    },
    [onAction]
  );

  const handleRefreshFeed = useCallback(async () => {
    setError(null);
    setWarning(null);
    setNotice(null);
    setRefreshing(true);
    try {
      const res = await onRefresh();
      if (res.warning) {
        setWarning(res.warning);
      } else if (res.source === 'live') {
        setNotice('Synced live upcoming hackathons from Devpost while preserving your saved events.');
      }
    } catch (err) {
      setError((err as Error).message || 'Could not refresh hackathon listings.');
    } finally {
      setRefreshing(false);
    }
  }, [onRefresh]);

  const hasSampleOnly = useMemo(
    () => workspace.hackathons.every((h) => (h.sourceType || 'sample') === 'sample'),
    [workspace.hackathons]
  );

  const filtered = useMemo(() => {
    const q = deferredSearch.trim().toLowerCase();
    return workspace.hackathons.filter((h) => {
      const matchesSearch =
        !q ||
        h.title.toLowerCase().includes(q) ||
        h.themes.some((t) => t.toLowerCase().includes(q)) ||
        h.organizer.toLowerCase().includes(q) ||
        (h.eligibility || '').toLowerCase().includes(q);
      if (!matchesSearch) return false;

      const normalizedMode = normalizeMode(h.mode);
      const matchesMode =
        modeFilter === 'All'
          ? true
          : modeFilter === 'Saved'
            ? h.bookmarked || h.applied
            : normalizedMode === modeFilter;
      if (!matchesMode) return false;

      const domain = h.domain || 'Open Innovation';
      if (domainFilter !== 'All' && domain !== domainFilter) return false;

      return true;
    });
  }, [deferredSearch, domainFilter, modeFilter, normalizeMode, workspace.hackathons]);

  return (
    <div className="space-y-6">
      <div className="surface-card-accent rounded-2xl p-6 sm:p-7 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
        <div>
          <div className="flex items-center gap-2 text-violet-300 mb-2">
            <Trophy className="h-5 w-5" />
            <span className="text-xs font-semibold">Module 5 · Hackathon Finder</span>
          </div>
          <h2 className="font-display text-2xl font-bold text-white">Compete, Ship Under Pressure, Stand Out</h2>
          <p className="text-sm text-slate-300 mt-1 max-w-2xl">
            Filter upcoming hackathons by mode and technical domain. Bookmark or register for events to sync cutoffs into
            your Dashboard Smart Notifications and Career Readiness Score.
          </p>
        </div>

        <button
          type="button"
          disabled={refreshing}
          onClick={() => void handleRefreshFeed()}
          className="self-start lg:self-center inline-flex items-center gap-2 rounded-xl bg-violet-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-violet-500 transition-colors disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer"
        >
          {refreshing ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RefreshCw className="h-3.5 w-3.5" />}
          Fetch Live Hackathons
        </button>
      </div>

      {hasSampleOnly && !warning && (
        <WarningBanner>
          Currently showing labeled <strong>Sample Listings</strong>. Click <strong>Fetch Live Hackathons</strong> above
          to attempt syncing live Devpost events.
        </WarningBanner>
      )}
      {warning && <WarningBanner>{warning}</WarningBanner>}
      {error && <ErrorBanner>{error}</ErrorBanner>}
      {notice && <SuccessBanner>{notice}</SuccessBanner>}

      <div className="space-y-3">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="relative flex-1 max-w-md">
            <Search className="h-4 w-4 text-slate-300 absolute left-3.5 top-1/2 -translate-y-1/2" aria-hidden="true" />
            <input
              aria-label="Search hackathons, organizers, themes, or eligibility"
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search hackathons, organizers, themes, eligibility..."
              className="w-full rounded-xl border border-slate-600 bg-[#0A0F1F] pl-10 pr-4 py-2.5 text-sm text-white placeholder:text-slate-400 focus:border-violet-400"
            />
          </div>

          <div
            role="group"
            aria-label="Filter hackathons by mode"
            className="flex flex-wrap items-center gap-1 p-1 rounded-xl bg-slate-900 border border-slate-700 w-fit"
          >
            {(['All', 'Online', 'Offline', 'Hybrid', 'Saved'] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                aria-pressed={modeFilter === tab}
                onClick={() => setModeFilter(tab)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  modeFilter === tab ? 'bg-violet-600 text-white' : 'text-slate-300 hover:text-white'
                }`}
              >
                {tab}
              </button>
            ))}
          </div>
        </div>

        <div role="group" aria-label="Filter hackathons by technical domain" className="flex flex-wrap items-center gap-2">
          <span className="text-xs text-slate-300 mr-1">Domain:</span>
          {DOMAIN_FILTERS.map((domain) => (
            <button
              key={domain}
              type="button"
              aria-pressed={domainFilter === domain}
              onClick={() => setDomainFilter(domain)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                domainFilter === domain
                  ? 'border-violet-400/60 bg-violet-600/25 text-violet-100'
                  : 'border-slate-700 bg-slate-900/70 text-slate-300 hover:text-white'
              }`}
            >
              {domain}
            </button>
          ))}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="surface-card rounded-2xl p-8 text-center text-sm text-slate-400">
          No hackathons match your current mode, domain, or search filters. Clear filters to view all events.
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {filtered.map((hack) => {
            const busy = busyId === hack.id;
            const modeLabel = normalizeMode(hack.mode);
            const isSample = (hack.sourceType || 'sample') === 'sample';
            return (
              <article key={hack.id} className="surface-card rounded-2xl p-6 flex flex-col justify-between">
                <div>
                  <div className="flex items-start justify-between gap-4 mb-2">
                    <div>
                      <p className="text-xs font-mono tabular-nums mb-1 flex flex-wrap items-center gap-1.5">
                        <span className={isSample ? 'text-amber-300' : 'text-emerald-400'}>
                          {isSample ? 'Sample Listing' : 'Live Feed'}
                        </span>
                        <span className="text-slate-400" aria-hidden="true">
                          ·
                        </span>
                        <span className="text-violet-300">{hack.domain || 'Open Innovation'}</span>
                        <span className="text-slate-400" aria-hidden="true">
                          ·
                        </span>
                        <span className="text-slate-200">{modeLabel}</span>
                        <span className="text-slate-400" aria-hidden="true">
                          ·
                        </span>
                        <span className="text-slate-300">{hack.dateLabel}</span>
                      </p>
                      <h3 className="font-display text-lg font-bold text-white">{hack.title}</h3>
                      <p className="text-xs text-slate-300 mt-0.5">
                        {hack.organizer} · {hack.location}
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={busy}
                      aria-pressed={hack.bookmarked}
                      onClick={() => void handleAction(hack, 'bookmark')}
                      aria-label={`Bookmark ${hack.title}`}
                      className={`p-2 rounded-xl border transition-colors shrink-0 cursor-pointer ${
                        hack.bookmarked
                          ? 'bg-violet-600/20 border-violet-400/50 text-violet-200'
                          : 'border-slate-600 text-slate-300 hover:text-white'
                      }`}
                    >
                      <Bookmark className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>

                  <div className="mt-3 space-y-1.5 text-xs text-slate-200">
                    <p>
                      <span className="text-slate-300 font-medium">Eligibility:</span>{' '}
                      {hack.eligibility || 'Open to enrolled university students'}
                    </p>
                    <p>
                      <span className="text-slate-300 font-medium">Prize Pool:</span> {hack.prizePool}
                    </p>
                    <p>
                      <span className="text-slate-300 font-medium">Themes & Match:</span> {hack.themes.join(' · ')} ({hack.matchScore}
                      % profile match)
                    </p>
                  </div>
                </div>

                <div className="mt-5 pt-4 border-t border-slate-800/80 flex flex-wrap items-center justify-between gap-3">
                  <span className="text-xs font-mono text-amber-300 tabular-nums">
                    Cutoff: {hack.deadline} ({hack.daysLeft}d left)
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={busy}
                      aria-pressed={hack.applied}
                      onClick={() => void handleAction(hack, 'apply')}
                      className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                        hack.applied
                          ? 'bg-emerald-500/20 border border-emerald-400/50 text-emerald-200'
                          : 'bg-violet-600 text-white hover:bg-violet-500'
                      }`}
                    >
                      {hack.applied && <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />}
                      {hack.applied ? 'Registered' : 'Mark Registered'}
                    </button>
                    <a
                      href={hack.registrationUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 rounded-xl border border-slate-700 px-3 py-2 text-xs font-medium text-slate-200 hover:bg-slate-800/70 transition-colors"
                    >
                      Register
                      <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
