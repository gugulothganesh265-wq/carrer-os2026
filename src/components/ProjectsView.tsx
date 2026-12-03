import { useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  Bookmark,
  CheckCircle2,
  FolderGit2,
  ListChecks,
  Loader2,
  Sparkles,
  X,
} from 'lucide-react';
import type { ProjectRecommendation, ProjectStatus, StudentWorkspace } from '../types';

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

  const selectedProject: ProjectRecommendation | null =
    workspace.projects.find((p) => p.id === selectedProjectId) || null;

  const completedCount = workspace.projects.filter((p) => p.status === 'completed').length;
  const inProgressCount = workspace.projects.filter((p) => p.status === 'in_progress').length;

  const handleGenerate = async (e: FormEvent) => {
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
  };

  const handleSave = async (id: string) => {
    setError(null);
    setBusyId(id);
    try {
      await onToggleSave(id);
    } catch (err) {
      setError((err as Error).message || 'Could not update project bookmark.');
    } finally {
      setBusyId(null);
    }
  };

  const handleStatusChange = async (id: string, status: ProjectStatus) => {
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
  };

  const filtered = workspace.projects.filter((p) => {
    const matchesDiff = difficultyFilter === 'All' ? true : p.difficulty === difficultyFilter;
    const matchesStatus = statusFilter === 'All' ? true : p.status === statusFilter;
    return matchesDiff && matchesStatus;
  });

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="surface-card-accent rounded-2xl p-6 sm:p-7 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
        <div>
          <div className="flex items-center gap-2 text-violet-300 mb-2">
            <FolderGit2 className="h-5 w-5" />
            <span className="text-xs font-semibold">Module 4 · AI Project Recommendations</span>
          </div>
          <h2 className="font-display text-2xl font-bold text-white">
            Tiered Portfolio Projects for {workspace.profile.careerGoal}
          </h2>
          <p className="text-sm text-slate-300 mt-1 max-w-2xl">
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
            className="w-64 rounded-xl border border-slate-700 bg-[#0A0F1F] px-3.5 py-2.5 text-xs text-white focus:border-violet-500 focus:outline-none"
          />
          <button
            type="submit"
            disabled={loading}
            className="inline-flex items-center gap-2 rounded-xl bg-violet-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-violet-500 transition-colors disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer"
          >
            {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5" />}
            Generate Projects
          </button>
        </form>
      </div>

      {/* Live Sync KPI Strip */}
      <section className="grid grid-cols-3 gap-4">
        <div className="surface-card rounded-2xl p-5">
          <p className="text-xs text-slate-400">Projects In Progress</p>
          <p className="font-display text-2xl font-bold text-violet-300 tabular-nums mt-1">{inProgressCount}</p>
        </div>
        <div className="surface-card rounded-2xl p-5">
          <p className="text-xs text-slate-400">Projects Completed</p>
          <p className="font-display text-2xl font-bold text-emerald-400 tabular-nums mt-1">{completedCount}</p>
        </div>
        <div className="surface-card rounded-2xl p-5">
          <p className="text-xs text-slate-400">Career Readiness Score</p>
          <p className="font-display text-2xl font-bold text-white tabular-nums mt-1">
            {workspace.profile.readinessScore} / 100
          </p>
        </div>
      </section>

      {error && (
        <div className="rounded-xl border border-rose-500/40 bg-rose-950/50 px-4 py-3 text-sm text-rose-200">
          {error}
        </div>
      )}

      {warning && (
        <div className="rounded-xl border border-amber-500/40 bg-amber-950/35 px-4 py-3 text-xs text-amber-100 flex items-center gap-2.5">
          <AlertTriangle className="h-4 w-4 text-amber-300 shrink-0" />
          <span>{warning}</span>
        </div>
      )}

      {statusNotice && (
        <div className="rounded-xl border border-emerald-500/40 bg-emerald-950/35 px-4 py-3 text-xs text-emerald-200 flex items-center gap-2.5">
          <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
          <span>{statusNotice}</span>
        </div>
      )}

      {/* Filter Controls */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-900 border border-slate-800 w-fit">
          {(['All', 'Beginner', 'Intermediate', 'Advanced'] as const).map((tier) => (
            <button
              key={tier}
              type="button"
              onClick={() => setDifficultyFilter(tier)}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                difficultyFilter === tier ? 'bg-violet-600 text-white' : 'text-slate-400 hover:text-white'
              }`}
            >
              {tier}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-900 border border-slate-800 w-fit">
          {(['All', 'not_started', 'in_progress', 'completed'] as const).map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                statusFilter === st ? 'bg-violet-600 text-white' : 'text-slate-400 hover:text-white'
              }`}
            >
              {st === 'All' ? 'All Statuses' : STATUS_LABELS[st]}
            </button>
          ))}
        </div>
      </div>

      {/* Project Cards */}
      {filtered.length === 0 ? (
        <div className="surface-card rounded-2xl p-8 text-center text-sm text-slate-400">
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
                        <span aria-hidden="true" className="text-slate-600">
                          ·
                        </span>
                        <span className="text-slate-400">{project.duration}</span>
                        <span aria-hidden="true" className="text-slate-600">
                          ·
                        </span>
                        <span
                          className={
                            project.status === 'completed'
                              ? 'text-emerald-400 font-semibold'
                              : project.status === 'in_progress'
                                ? 'text-amber-300 font-semibold'
                                : 'text-slate-400'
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
                      onClick={() => void handleSave(project.id)}
                      aria-label={`Save ${project.title}`}
                      className={`p-2 rounded-xl border transition-colors shrink-0 cursor-pointer ${
                        project.saved
                          ? 'bg-violet-600/20 border-violet-400/50 text-violet-200'
                          : 'border-slate-700 text-slate-400 hover:text-white'
                      }`}
                    >
                      <Bookmark className="h-4 w-4" />
                    </button>
                  </div>

                  <p className="text-sm text-slate-300 leading-relaxed mb-4">{project.summary}</p>

                  <p className="text-xs text-slate-400 mb-4">
                    <span className="text-slate-200 font-medium">Tech Stack:</span> {project.techStack.join(' · ')}
                  </p>

                  <div className="pt-4 border-t border-slate-800/80 mb-4">
                    <p className="text-xs font-semibold text-slate-200 mb-2">Core Deliverables</p>
                    <ul className="space-y-1.5 text-xs text-slate-300">
                      {project.deliverables.map((d) => (
                        <li key={d} className="flex items-start gap-2">
                          <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400 shrink-0 mt-0.5" />
                          <span>{d}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>

                <div className="pt-4 border-t border-slate-800/80 space-y-4">
                  <div>
                    <p className="text-xs font-semibold text-violet-300 mb-1">Resume Impact Template</p>
                    <p className="text-xs text-slate-300 italic">“{project.resumeImpact}”</p>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-900 border border-slate-800">
                      {(['not_started', 'in_progress', 'completed'] as const).map((st) => (
                        <button
                          key={st}
                          type="button"
                          disabled={busy}
                          onClick={() => void handleStatusChange(project.id, st)}
                          className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                            project.status === st
                              ? st === 'completed'
                                ? 'bg-emerald-600 text-white'
                                : st === 'in_progress'
                                  ? 'bg-amber-600 text-white'
                                  : 'bg-slate-700 text-white'
                              : 'text-slate-400 hover:text-white'
                          }`}
                        >
                          {STATUS_LABELS[st]}
                        </button>
                      ))}
                    </div>

                    <button
                      type="button"
                      onClick={() => setSelectedProjectId(project.id)}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-violet-500/40 bg-violet-600/15 px-3.5 py-2 text-xs font-semibold text-violet-200 hover:bg-violet-600/25 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <ListChecks className="h-3.5 w-3.5" />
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
        <div className="fixed inset-0 z-50 flex justify-end">
          <div
            className="flex-1 bg-black/65 backdrop-blur-xs"
            onClick={() => setSelectedProjectId(null)}
            aria-hidden="true"
          />
          <aside
            aria-label="Project Implementation Guide"
            className="w-full max-w-xl h-full overflow-y-auto bg-[#0D1326] border-l border-slate-800 p-6 sm:p-8 flex flex-col justify-between"
          >
            <div className="space-y-6">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="text-xs font-mono text-violet-300 tabular-nums">
                    {selectedProject.difficulty} · {selectedProject.duration} · {STATUS_LABELS[selectedProject.status]}
                  </p>
                  <h3 className="font-display text-xl font-bold text-white mt-1">{selectedProject.title}</h3>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedProjectId(null)}
                  aria-label="Close drawer"
                  className="rounded-lg border border-slate-700 p-2 text-slate-400 hover:text-white cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <p className="text-sm text-slate-300 leading-relaxed">{selectedProject.summary}</p>

              <div className="py-4 border-y border-slate-800/80 text-xs">
                <p className="text-slate-400 mb-1 font-medium">Recommended Tech Stack</p>
                <p className="text-slate-100">{selectedProject.techStack.join(' · ')}</p>
              </div>

              <div>
                <h4 className="font-display text-sm font-semibold text-white mb-3">
                  Step-by-Step Implementation Guide
                </h4>
                <ol className="space-y-3">
                  {(selectedProject.implementationSteps || []).map((stepText, idx) => (
                    <li
                      key={idx}
                      className="flex items-start gap-3 text-sm text-slate-200 leading-relaxed"
                    >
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
                <p className="text-xs text-slate-300 italic">“{selectedProject.resumeImpact}”</p>
              </div>
            </div>

            <div className="pt-6 mt-6 border-t border-slate-800/80 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-900 border border-slate-800">
                {(['not_started', 'in_progress', 'completed'] as const).map((st) => (
                  <button
                    key={st}
                    type="button"
                    disabled={busyId === selectedProject.id}
                    onClick={() => void handleStatusChange(selectedProject.id, st)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                      selectedProject.status === st
                        ? st === 'completed'
                          ? 'bg-emerald-600 text-white'
                          : st === 'in_progress'
                            ? 'bg-amber-600 text-white'
                            : 'bg-slate-700 text-white'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    {STATUS_LABELS[st]}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={() => setSelectedProjectId(null)}
                className="rounded-xl border border-slate-700 px-4 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-800 cursor-pointer"
              >
                Done
              </button>
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}
