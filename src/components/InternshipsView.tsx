import { useCallback, useDeferredValue, useMemo, useState } from 'react';
import { Bookmark, Briefcase, CheckCircle2, ExternalLink, Loader2, RefreshCw, Search } from 'lucide-react';
import type { InternshipItem, StudentWorkspace } from '../types';
import { ErrorBanner, SuccessBanner, WarningBanner } from './common/StatusBanner';

interface InternshipsViewProps {
  workspace: StudentWorkspace;
  onAction: (id: string, action: 'bookmark' | 'apply') => Promise<void>;
  onRefresh: () => Promise<{ warning?: string }>;
}

const DOMAIN_FILTERS = ['All', 'AI/ML', 'Full-Stack', 'Backend', 'Developer Tools'] as const;

export function InternshipsView({ workspace, onAction, onRefresh }: InternshipsViewProps) {
  const [search, setSearch] = useState('');
  const [modeFilter, setModeFilter] = useState<'All' | 'Remote' | 'Offline / On-site' | 'Hybrid' | 'Saved'>('All');
  const [domainFilter, setDomainFilter] = useState<(typeof DOMAIN_FILTERS)[number]>('All');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [warning, setWarning] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const deferredSearch = useDeferredValue(search);

  const handleAction = useCallback(
    async (item: InternshipItem, action: 'bookmark' | 'apply') => {
      setError(null);
      setNotice(null);
      setBusyId(item.id);
      try {
        await onAction(item.id, action);
        if (action === 'bookmark') {
          setNotice(
            !item.bookmarked
              ? `Saved "${item.role}" at ${item.company} — deadline synced to Dashboard Smart Notifications.`
              : `Removed saved status for "${item.role}".`
          );
        } else {
          setNotice(
            !item.applied
              ? `Tracked application for "${item.role}" at ${item.company} — Career Readiness Score and notifications updated.`
              : `Unmarked application for "${item.role}".`
          );
        }
      } catch (err) {
        setError((err as Error).message || 'Could not update internship status.');
      } finally {
        setBusyId(null);
      }
    },
    [onAction]
  );

  const handleRefreshMatches = useCallback(async () => {
    setError(null);
    setWarning(null);
    setNotice(null);
    setRefreshing(true);
    try {
      const res = await onRefresh();
      if (res.warning) {
        setWarning(res.warning);
      }
      setNotice(`Recalculated skill match scores for ${workspace.profile.careerGoal}.`);
    } catch (err) {
      setError((err as Error).message || 'Could not refresh internship matches.');
    } finally {
      setRefreshing(false);
    }
  }, [onRefresh, workspace.profile.careerGoal]);

  const filtered = useMemo(() => {
    const q = deferredSearch.trim().toLowerCase();
    return workspace.internships.filter((item) => {
      const matchesSearch =
        !q ||
        item.role.toLowerCase().includes(q) ||
        item.company.toLowerCase().includes(q) ||
        (item.eligibility || '').toLowerCase().includes(q) ||
        item.requiredSkills.some((s) => s.toLowerCase().includes(q));
      if (!matchesSearch) return false;

      const matchesMode =
        modeFilter === 'All'
          ? true
          : modeFilter === 'Saved'
            ? item.bookmarked || item.applied
            : modeFilter === 'Offline / On-site'
              ? item.mode === 'On-site'
              : item.mode === modeFilter;
      if (!matchesMode) return false;

      const domain = item.domain || 'Full-Stack';
      if (domainFilter !== 'All' && domain !== domainFilter) return false;

      return true;
    });
  }, [deferredSearch, domainFilter, modeFilter, workspace.internships]);

  return (
    <div className="space-y-6">
      <div className="surface-card-accent rounded-2xl p-6 sm:p-7 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
        <div>
          <div className="flex items-center gap-2 text-violet-300 mb-2">
            <Briefcase className="h-5 w-5" />
            <span className="text-xs font-semibold">Module 6 · Internship Finder</span>
          </div>
          <h2 className="font-display text-2xl font-bold text-white">Targeted Internship Pipeline</h2>
          <p className="text-sm text-slate-300 mt-1 max-w-2xl">
            Scored against your {workspace.profile.skills.length} skills for{' '}
            <span className="text-white font-medium">{workspace.profile.careerGoal}</span>. Save or mark applications
            to update Dashboard smart notifications and your Career Readiness Score.
          </p>
        </div>

        <button
          type="button"
          disabled={refreshing}
          onClick={() => void handleRefreshMatches()}
          className="self-start lg:self-center inline-flex items-center gap-2 rounded-xl bg-violet-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-violet-500 transition-colors disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer"
        >
          {refreshing ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RefreshCw className="h-3.5 w-3.5" />}
          Refresh Skill Matches
        </button>
      </div>

      <WarningBanner>
        {warning ||
          'Sample / Demo Internship Feed: Live external job-board APIs are not connected in this preview. Listings below are clearly labeled sample opportunities scored against your profile.'}
      </WarningBanner>
      {error && <ErrorBanner>{error}</ErrorBanner>}
      {notice && <SuccessBanner>{notice}</SuccessBanner>}

      <div className="space-y-3">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="relative flex-1 max-w-md">
            <Search className="h-4 w-4 text-slate-300 absolute left-3.5 top-1/2 -translate-y-1/2" aria-hidden="true" />
            <input
              aria-label="Search internships by role, company, eligibility, or required skill"
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search role, company, eligibility, or required skill..."
              className="w-full rounded-xl border border-slate-600 bg-[#0A0F1F] pl-10 pr-4 py-2.5 text-sm text-white placeholder:text-slate-400 focus:border-violet-400"
            />
          </div>

          <div
            role="group"
            aria-label="Filter internships by work mode"
            className="flex flex-wrap items-center gap-1 p-1 rounded-xl bg-slate-900 border border-slate-700 w-fit"
          >
            {(['All', 'Remote', 'Offline / On-site', 'Hybrid', 'Saved'] as const).map((tab) => (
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

        <div role="group" aria-label="Filter internships by role domain" className="flex flex-wrap items-center gap-2">
          <span className="text-xs text-slate-300 mr-1">Role / Domain:</span>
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
          No internships match your search, work-mode, or domain criteria. Try clearing your filters.
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {filtered.map((item) => {
            const busy = busyId === item.id;
            const isSample = (item.sourceType || 'sample') === 'sample';
            return (
              <article key={item.id} className="surface-card rounded-2xl p-6 flex flex-col justify-between">
                <div>
                  <div className="flex items-start justify-between gap-4 mb-2">
                    <div>
                      <p className="text-xs font-mono tabular-nums mb-1 flex flex-wrap items-center gap-1.5">
                        <span className="text-amber-300">{isSample ? 'Sample Feed' : 'Live Feed'}</span>
                        <span className="text-slate-400" aria-hidden="true">
                          ·
                        </span>
                        <span className="text-emerald-300">{item.matchScore}% Skill Match</span>
                        <span className="text-slate-400" aria-hidden="true">
                          ·
                        </span>
                        <span className="text-violet-300">{item.domain || 'Full-Stack'}</span>
                        <span className="text-slate-400" aria-hidden="true">
                          ·
                        </span>
                        <span className="text-slate-200">{item.mode === 'On-site' ? 'On-site / Offline' : item.mode}</span>
                      </p>
                      <h3 className="font-display text-lg font-bold text-white">{item.role}</h3>
                      <p className="text-xs text-slate-300 mt-0.5">
                        {item.company} · {item.location} · {item.stipend}
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={busy}
                      aria-pressed={item.bookmarked}
                      onClick={() => void handleAction(item, 'bookmark')}
                      aria-label={`Bookmark ${item.role}`}
                      className={`p-2 rounded-xl border transition-colors shrink-0 cursor-pointer ${
                        item.bookmarked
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
                      {item.eligibility || 'Undergraduate/Graduate CS & Engineering students'}
                    </p>
                    <p>
                      <span className="text-slate-300 font-medium">Required Skills:</span> {item.requiredSkills.join(' · ')}
                    </p>
                  </div>
                </div>

                <div className="mt-5 pt-4 border-t border-slate-800/80 flex flex-wrap items-center justify-between gap-3">
                  <span className="text-xs font-mono text-amber-300 tabular-nums">
                    Apply by {item.deadline} ({item.daysLeft}d left)
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={busy}
                      aria-pressed={item.applied}
                      onClick={() => void handleAction(item, 'apply')}
                      className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                        item.applied
                          ? 'bg-emerald-500/20 border border-emerald-400/50 text-emerald-200'
                          : 'bg-violet-600 text-white hover:bg-violet-500'
                      }`}
                    >
                      {item.applied && <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />}
                      {item.applied ? 'Applied' : 'Mark Applied'}
                    </button>
                    <a
                      href={item.applyUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 rounded-xl border border-slate-700 px-3 py-2 text-xs font-medium text-slate-200 hover:bg-slate-800/70 transition-colors"
                    >
                      Apply Link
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
