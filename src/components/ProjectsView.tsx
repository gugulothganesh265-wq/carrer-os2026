import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { Bookmark, CheckCircle2, FolderGit2, ListChecks, Loader2, Sparkles, X } from 'lucide-react';
import type { ProjectRecommendation, ProjectStatus, StudentWorkspace } from '../types';
import { ErrorBanner, SuccessBanner, WarningBanner } from './common/StatusBanner';

interface ProjectsViewProps {
  workspace: StudentWorkspace;
  onToggleSave: (projectId: string) => Promise<void>;
  onSetStatus: (projectId: string, status: ProjectStatus) => Promise<void>;
  onGenerateProjects: (payload: { careerGoal: string; focusTopic: string }) => Promise<{ warning?: string }>;
}

const STATUS_LABELS: Record<ProjectStatus, string> = {
  not_started: 'Not Started',
  in_progress: 'In Progress',
  completed: 'Completed',
};

export function ProjectsView({
  workspace,
  onToggleSave,
  onSetStatus,
  onGenerateProjects,
}: ProjectsViewProps) {
  const [focusTopic, setFocusTopic] = useState('Full-Stack AI & Developer Productivity');
  const [difficultyFilter, setDifficultyFilter] = useState<'All' | 'Beginner' | 'Intermediate' | 'Advanced'>('All');
  const [statusFilter, setStatusFilter] = useState<'All' | ProjectStatus>('All');
  const [selectedProjectId, setSelectedProjectId] = useState<string | null>(null);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [warning, setWarning] = useState<string | null>(null);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const drawerRef = useRef<HTMLElement | null>(null);
  const closeButtonRef = useRef<HTMLButtonElement | null>(null);
  const lastTriggerRef = useRef<HTMLButtonElement | null>(null);

  const selectedProject: ProjectRecommendation | null = useMemo(
    () => workspace.projects.find((p) => p.id === selectedProjectId) || null,
    [selectedProjectId, workspace.projects]
  );

  useEffect(() => {
    if (!selectedProject) return;
    closeButtonRef.current?.focus();

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        setSelectedProjectId(null);
        return;
      }
      if (e.key === 'Tab' && drawerRef.current) {
        const focusables = drawerRef.current.querySelectorAll<HTMLElement>(
          'button:not([disabled]), a[href], input:not([disabled]), [tabindex]:not([tabindex="-1"])'
        );
        if (focusables.length === 0) return;
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      lastTriggerRef.current?.focus();
    };
  }, [selectedProject]);

  const { completedCount, inProgressCount } = useMemo(
    () => ({
      completedCount: workspace.projects.filter((p) => p.status === 'completed').length,
      inProgressCount: workspace.projects.filter((p) => p.status === 'in_progress').length,
    }),
    [workspace.projects]
  );

  const handleGenerate = useCallback(
    async (e: FormEvent) => {
      e.preventDefault();
      setError(null);
      setWarning(null);
      setStatusNotice(null);
      setLoading(true);
      try {
        const res = await onGenerateProjects({
          careerGoal: workspace.profile.careerGoal,
          focusTopic: focusTopic.trim() || 'Full-Stack AI Systems',
        });
        if (res.warning) {
          setWarning(res.warning);
        }
      } catch (err) {
        setError((err as Error).message || 'Could not generate project recommendations.');
      } finally {
        setLoading(false);
      }
    },
    [focusTopic, onGenerateProjects, workspace.profile.careerGoal]
  );

  const handleSave = useCallback(
    async (id: string) => {
      setError(null);
      setBusyId(id);
      try {
        await onToggleSave(id);
      } catch (err) {
        setError((err as Error).message || 'Could not update project bookmark.');
      } finally {
        setBusyId(null);
      }
    },
    [onToggleSave]
  );

  const handleStatusChange = useCallback(
    async (id: string, status: ProjectStatus) => {
      setError(null);
      setStatusNotice(null);
      setBusyId(id);
      try {
        await onSetStatus(id, status);
        const proj = workspace.projects.find((p) => p.id === id);
        if (proj) {
          setStatusNotice(
            status === 'completed'
              ? `"${proj.title}" marked Completed — Career Readiness Score, Portfolio Shipper badge, and Recent Activities updated.`
              : status === 'in_progress'
                ? `"${proj.title}" marked In Progress — Career Readiness Score and Recent Activities updated.`
                : `"${proj.title}" reset to Not Started.`
          );
        }
      } catch (err) {
        setError((err as Error).message || 'Could not update project status.');
      } finally {
        setBusyId(null);
      }
    },
    [onSetStatus, workspace.projects]
  );

  const filtered = useMemo(
    () =>
      workspace.projects.filter((p) => {
        const matchesDiff = difficultyFilter === 'All' ? true : p.difficulty === difficultyFilter;
        const matchesStatus = statusFilter === 'All' ? true : p.status === statusFilter;
        return matchesDiff && matchesStatus;
      }),
    [difficultyFilter, statusFilter, workspace.projects]
  );

  const statusButtonClasses = (current: ProjectStatus, target: ProjectStatus) => {
    if (current !== target) return 'text-slate-300 hover:text-white';
    if (target === 'completed') return 'bg-emerald-700 text-white';
    if (target === 'in_progress') return 'bg-amber-400 text-slate-950';
    return 'bg-slate-700 text-white';
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="surface-card-accent rounded-2xl p-6 sm:p-7 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
        <div>
          <div className="flex items-center gap-2 text-violet-300 mb-2">
            <FolderGit2 className="h-5 w-5" aria-hidden="true" />
            <span className="text-xs font-semibold">Module 4 · AI Project Recommendations</span>
          </div>
          <h2 className="font-display text-2xl font-bold text-white">
            Tiered Portfolio Projects for {workspace.profile.careerGoal}
          </h2>
          <p className="text-sm text-slate-200 mt-1 max-w-2xl">
            Calibrated to your {workspace.profile.experienceLevel} level ({workspace.profile.skills.length} rated
            skills) across Beginner, Intermediate, and Advanced tiers. Marking a project In Progress or Completed updates
            your Career Readiness Score, badges, and activities automatically.
          </p>
        </div>

        <form onSubmit={(e) => void handleGenerate(e)} className="flex flex-wrap items-center gap-3 shrink-0">
          <input
            aria-label="Project Focus Topic"
            type="text"
            value={focusTopic}
            onChange={(e) => setFocusTopic(e.target.value)}
            placeholder="Focus domain (e.g., RAG, FinTech)"
            className="w-64 rounded-xl border border-slate-600 bg-[#0A0F1F] px-3.5 py-2.5 text-xs text-white placeholder:text-slate-400 focus:border-violet-400"
          />
          <button
            type="submit"
            disabled={loading}
            className="inline-flex items-center gap-2 rounded-xl bg-violet-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-violet-500 transition-colors disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer"
          >
            {loading ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
            ) : (
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            Generate Projects
          </button>
        </form>
      </div>

      {/* Live Sync KPI Strip */}
      <section aria-label="Project metrics summary" className="grid grid-cols-3 gap-4">
        <div className="surface-card rounded-2xl p-5">
          <p className="text-xs text-slate-300">Projects In Progress</p>
          <p className="font-display text-2xl font-bold text-violet-300 tabular-nums mt-1">{inProgressCount}</p>
        </div>
        <div className="surface-card rounded-2xl p-5">
          <p className="text-xs text-slate-300">Projects Completed</p>
          <p className="font-display text-2xl font-bold text-emerald-300 tabular-nums mt-1">{completedCount}</p>
        </div>
        <div className="surface-card rounded-2xl p-5">
          <p className="text-xs text-slate-300">Career Readiness Score</p>
          <p className="font-display text-2xl font-bold text-white tabular-nums mt-1">
            {workspace.profile.readinessScore} / 100
          </p>
        </div>
      </section>

      {error && <ErrorBanner className="text-sm">{error}</ErrorBanner>}
      {warning && <WarningBanner>{warning}</WarningBanner>}
      {statusNotice && <SuccessBanner>{statusNotice}</SuccessBanner>}

      {/* Filter Controls */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div
          role="group"
          aria-label="Filter projects by difficulty tier"
          className="flex items-center gap-1 p-1 rounded-xl bg-slate-900 border border-slate-700 w-fit"
        >
          {(['All', 'Beginner', 'Intermediate', 'Advanced'] as const).map((tier) => (
            <button
              key={tier}
              type="button"
              aria-pressed={difficultyFilter === tier}
              onClick={() => setDifficultyFilter(tier)}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                difficultyFilter === tier ? 'bg-violet-600 text-white' : 'text-slate-300 hover:text-white'
              }`}
            >
              {tier}
            </button>
          ))}
        </div>

        <div
          role="group"
          aria-label="Filter projects by completion status"
          className="flex items-center gap-1 p-1 rounded-xl bg-slate-900 border border-slate-700 w-fit"
        >
          {(['All', 'not_started', 'in_progress', 'completed'] as const).map((st) => (
            <button
              key={st}
              type="button"
              aria-pressed={statusFilter === st}
              onClick={() => setStatusFilter(st)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                statusFilter === st ? 'bg-violet-600 text-white' : 'text-slate-300 hover:text-white'
              }`}
            >
              {st === 'All' ? 'All Statuses' : STATUS_LABELS[st]}
            </button>
          ))}
        </div>
      </div>

      {/* Project Cards */}
      {filtered.length === 0 ? (
        <div className="surface-card rounded-2xl p-8 text-center text-sm text-slate-300">
          No projects match the current filters. Clear filters or generate new tailored projects above.
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {filtered.map((project) => {
            const busy = busyId === project.id;
            return (
              <article key={project.id} className="surface-card rounded-2xl p-6 flex flex-col justify-between">
                <div>
                  <div className="flex items-start justify-between gap-4 mb-2">
                    <div>
                      <p className="text-xs font-mono tabular-nums mb-1 flex flex-wrap items-center gap-2">
                        <span className="text-violet-300">{project.difficulty}</span>
                        <span aria-hidden="true" className="text-slate-400">
                          ·
                        </span>
                        <span className="text-slate-300">{project.duration}</span>
                        <span aria-hidden="true" className="text-slate-400">
                          ·
                        </span>
                        <span
                          className={
                            project.status === 'completed'
                              ? 'text-emerald-300 font-semibold'
                              : project.status === 'in_progress'
                                ? 'text-amber-300 font-semibold'
                                : 'text-slate-300'
                          }
                        >
                          {STATUS_LABELS[project.status]}
                        </span>
                      </p>
                      <h3 className="font-display text-lg font-bold text-white">{project.title}</h3>
                    </div>

                    <button
                      type="button"
                      disabled={busy}
                      aria-pressed={project.saved}
                      onClick={() => void handleSave(project.id)}
                      aria-label={`Save ${project.title}`}
                      className={`p-2 rounded-xl border transition-colors shrink-0 cursor-pointer ${
                        project.saved
                          ? 'bg-violet-600/20 border-violet-400/50 text-violet-200'
                          : 'border-slate-600 text-slate-300 hover:text-white'
                      }`}
                    >
                      <Bookmark className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>

                  <p className="text-sm text-slate-200 leading-relaxed mb-4">{project.summary}</p>

                  <p className="text-xs text-slate-300 mb-4">
                    <span className="text-white font-medium">Tech Stack:</span> {project.techStack.join(' · ')}
                  </p>

                  <div className="pt-4 border-t border-slate-800/80 mb-4">
                    <p className="text-xs font-semibold text-slate-100 mb-2">Core Deliverables</p>
                    <ul className="space-y-1.5 text-xs text-slate-200">
                      {project.deliverables.map((d) => (
                        <li key={d} className="flex items-start gap-2">
                          <CheckCircle2 className="h-3.5 w-3.5 text-emerald-300 shrink-0 mt-0.5" aria-hidden="true" />
                          <span>{d}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>

                <div className="pt-4 border-t border-slate-800/80 space-y-4">
                  <div>
                    <p className="text-xs font-semibold text-violet-300 mb-1">Resume Impact Template</p>
                    <p className="text-xs text-slate-200 italic">“{project.resumeImpact}”</p>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div
                      role="group"
                      aria-label={`Status for ${project.title}`}
                      className="flex items-center gap-1 p-1 rounded-xl bg-slate-900 border border-slate-700"
                    >
                      {(['not_started', 'in_progress', 'completed'] as const).map((st) => (
                        <button
                          key={st}
                          type="button"
                          disabled={busy}
                          aria-pressed={project.status === st}
                          onClick={() => void handleStatusChange(project.id, st)}
                          className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-colors whitespace-nowrap cursor-pointer ${statusButtonClasses(
                            project.status,
                            st
                          )}`}
                        >
                          {STATUS_LABELS[st]}
                        </button>
                      ))}
                    </div>

                    <button
                      type="button"
                      onClick={(e) => {
                        lastTriggerRef.current = e.currentTarget;
                        setSelectedProjectId(project.id);
                      }}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-violet-400/50 bg-violet-600/20 px-3.5 py-2 text-xs font-semibold text-violet-100 hover:bg-violet-600/30 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <ListChecks className="h-3.5 w-3.5" aria-hidden="true" />
                      Implementation Steps ({(project.implementationSteps || []).length})
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Step-by-Step Implementation Drawer */}
      {selectedProject && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="project-drawer-title"
          className="fixed inset-0 z-50 flex justify-end"
        >
          <div
            className="flex-1 bg-black/70 backdrop-blur-xs"
            onClick={() => setSelectedProjectId(null)}
            aria-hidden="true"
          />
          <section
            ref={drawerRef}
            className="w-full max-w-xl h-full overflow-y-auto bg-[#0D1326] border-l border-slate-700 p-6 sm:p-8 flex flex-col justify-between"
          >
            <div className="space-y-6">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="text-xs font-mono text-violet-300 tabular-nums">
                    {selectedProject.difficulty} · {selectedProject.duration} · {STATUS_LABELS[selectedProject.status]}
                  </p>
                  <h3 id="project-drawer-title" className="font-display text-xl font-bold text-white mt-1">
                    {selectedProject.title}
                  </h3>
                </div>
                <button
                  ref={closeButtonRef}
                  type="button"
                  onClick={() => setSelectedProjectId(null)}
                  aria-label="Close implementation drawer"
                  className="rounded-lg border border-slate-600 p-2 text-slate-300 hover:text-white cursor-pointer"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>

              <p className="text-sm text-slate-200 leading-relaxed">{selectedProject.summary}</p>

              <div className="py-4 border-y border-slate-800/80 text-xs">
                <p className="text-slate-300 mb-1 font-medium">Recommended Tech Stack</p>
                <p className="text-white">{selectedProject.techStack.join(' · ')}</p>
              </div>

              <div>
                <h4 className="font-display text-sm font-semibold text-white mb-3">
                  Step-by-Step Implementation Guide
                </h4>
                <ol className="space-y-3">
                  {(selectedProject.implementationSteps || []).map((stepText, idx) => (
                    <li key={idx} className="flex items-start gap-3 text-sm text-slate-200 leading-relaxed">
                      <span className="font-mono text-xs font-semibold text-violet-300 mt-0.5 tabular-nums shrink-0">
                        0{idx + 1}.
                      </span>
                      <span>{stepText}</span>
                    </li>
                  ))}
                </ol>
              </div>

              <div className="pt-4 border-t border-slate-800/80">
                <p className="text-xs font-semibold text-violet-300 mb-1">Resume Impact Bullet</p>
                <p className="text-xs text-slate-200 italic">“{selectedProject.resumeImpact}”</p>
              </div>
            </div>

            <div className="pt-6 mt-6 border-t border-slate-800/80 flex flex-wrap items-center justify-between gap-3">
              <div
                role="group"
                aria-label={`Update status for ${selectedProject.title}`}
                className="flex items-center gap-1 p-1 rounded-xl bg-slate-900 border border-slate-700"
              >
                {(['not_started', 'in_progress', 'completed'] as const).map((st) => (
                  <button
                    key={st}
                    type="button"
                    disabled={busyId === selectedProject.id}
                    aria-pressed={selectedProject.status === st}
                    onClick={() => void handleStatusChange(selectedProject.id, st)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${statusButtonClasses(
                      selectedProject.status,
                      st
                    )}`}
                  >
                    {STATUS_LABELS[st]}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={() => setSelectedProjectId(null)}
                className="rounded-xl border border-slate-600 px-4 py-2 text-xs font-semibold text-slate-100 hover:bg-slate-800 cursor-pointer"
              >
                Done
              </button>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
