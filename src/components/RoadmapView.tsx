import { useCallback, useMemo, useState, type FormEvent } from 'react';
import { BookOpen, Check, Clock, ExternalLink, Loader2, Map, Sparkles } from 'lucide-react';
import type { StudentWorkspace } from '../types';
import { ErrorBanner, WarningBanner } from './common/StatusBanner';

interface RoadmapViewProps {
  workspace: StudentWorkspace;
  onToggleMilestone: (milestoneId: string) => Promise<void>;
  onGenerateRoadmap: (payload: {
    careerGoal: string;
    weeklyHours: number;
    timeframeWeeks: number;
  }) => Promise<{ warning?: string }>;
}

export function RoadmapView({ workspace, onToggleMilestone, onGenerateRoadmap }: RoadmapViewProps) {
  const [careerGoal, setCareerGoal] = useState(workspace.profile.careerGoal);
  const [weeklyHours, setWeeklyHours] = useState('10');
  const [timeframeWeeks, setTimeframeWeeks] = useState('9');
  const [levelFilter, setLevelFilter] = useState<'All' | 'Beginner' | 'Intermediate' | 'Advanced'>('All');
  const [generating, setGenerating] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [warning, setWarning] = useState<string | null>(null);

  const { allMilestones, completedCount, remainingHours } = useMemo(() => {
    const milestones = workspace.roadmap.flatMap((p) => p.milestones);
    const done = milestones.filter((m) => m.completed).length;
    const hours = milestones.filter((m) => !m.completed).reduce((sum, m) => sum + m.estimatedHours, 0);
    return { allMilestones: milestones, completedCount: done, remainingHours: hours };
  }, [workspace.roadmap]);

  const handleGenerate = useCallback(
    async (e: FormEvent) => {
      e.preventDefault();
      setError(null);
      setWarning(null);
      if (careerGoal.trim().length < 2) {
        setError('Enter a target career goal to build a personalized roadmap.');
        return;
      }
      setGenerating(true);
      try {
        const res = await onGenerateRoadmap({
          careerGoal: careerGoal.trim(),
          weeklyHours: Number(weeklyHours) || 10,
          timeframeWeeks: Number(timeframeWeeks) || 9,
        });
        if (res.warning) {
          setWarning(res.warning);
        }
      } catch (err) {
        setError((err as Error).message || 'Could not generate roadmap.');
      } finally {
        setGenerating(false);
      }
    },
    [careerGoal, onGenerateRoadmap, timeframeWeeks, weeklyHours]
  );

  const handleMilestoneClick = useCallback(
    async (id: string) => {
      setBusyId(id);
      try {
        await onToggleMilestone(id);
      } finally {
        setBusyId(null);
      }
    },
    [onToggleMilestone]
  );

  const visiblePhases = useMemo(
    () => workspace.roadmap.filter((phase) => (levelFilter === 'All' ? true : phase.level === levelFilter)),
    [levelFilter, workspace.roadmap]
  );

  return (
    <div className="space-y-6">
      {/* Header + Generator Controls */}
      <div className="surface-card-accent rounded-2xl p-6 sm:p-7 flex flex-col xl:flex-row xl:items-center justify-between gap-6">
        <div className="space-y-2">
          <div className="flex items-center gap-2 text-violet-300">
            <Map className="h-5 w-5" />
            <span className="text-xs font-semibold">Module 2 · Personalized Learning Roadmap</span>
          </div>
          <h2 className="font-display text-2xl font-bold text-white">
            {workspace.profile.careerGoal}
          </h2>
          <p className="text-sm text-slate-300 max-w-2xl">
            Step-by-step Beginner, Intermediate, and Advanced progression with free learning resources. Toggling
            milestones recalculates your Dashboard progress and Career Readiness Score in real time.
          </p>
        </div>

        <form onSubmit={(e) => void handleGenerate(e)} className="flex flex-wrap items-end gap-3 shrink-0">
          <div>
            <label htmlFor="rm-goal" className="block text-xs text-slate-300 mb-1">
              Target Career Goal
            </label>
            <input
              id="rm-goal"
              type="text"
              value={careerGoal}
              onChange={(e) => setCareerGoal(e.target.value)}
              className="w-52 rounded-xl border border-slate-600 bg-[#0A0F1F] px-3 py-2 text-xs text-white focus:border-violet-400"
            />
          </div>
          <div>
            <label htmlFor="rm-hours" className="block text-xs text-slate-200 mb-1">
              Hrs / Week
            </label>
            <input
              id="rm-hours"
              type="number"
              min={3}
              max={40}
              value={weeklyHours}
              onChange={(e) => setWeeklyHours(e.target.value)}
              className="w-20 rounded-xl border border-slate-600 bg-[#0A0F1F] px-3 py-2 text-xs text-white font-mono tabular-nums focus:border-violet-400"
            />
          </div>
          <div>
            <label htmlFor="rm-weeks" className="block text-xs text-slate-200 mb-1">
              Weeks
            </label>
            <input
              id="rm-weeks"
              type="number"
              min={4}
              max={24}
              value={timeframeWeeks}
              onChange={(e) => setTimeframeWeeks(e.target.value)}
              className="w-20 rounded-xl border border-slate-600 bg-[#0A0F1F] px-3 py-2 text-xs text-white font-mono tabular-nums focus:border-violet-400"
            />
          </div>
          <button
            type="submit"
            disabled={generating}
            className="inline-flex items-center gap-2 rounded-xl bg-violet-600 px-4 py-2 text-xs font-semibold text-white hover:bg-violet-500 transition-colors disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer"
          >
            {generating ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5" />}
            Generate Roadmap
          </button>
        </form>
      </div>

      {/* Live Sync Progress Strip */}
      <section className="surface-card rounded-2xl p-6">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-5 pb-5 border-b border-slate-800/80">
          <div>
            <p className="text-xs text-slate-400">Overall Completion</p>
            <p className="font-display text-2xl font-bold text-white tabular-nums mt-1">
              {workspace.profile.learningProgress}%
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-400">Milestones Completed</p>
            <p className="font-display text-2xl font-bold text-violet-300 tabular-nums mt-1">
              {completedCount} / {allMilestones.length}
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-400">Remaining Study Hours</p>
            <p className="font-display text-2xl font-bold text-white tabular-nums mt-1">{remainingHours}h</p>
          </div>
          <div>
            <p className="text-xs text-slate-400">Career Readiness Score</p>
            <p className="font-display text-2xl font-bold text-emerald-400 tabular-nums mt-1">
              {workspace.profile.readinessScore} / 100
            </p>
          </div>
        </div>

        <div className="pt-4">
          <div
            role="progressbar"
            aria-label="Overall Learning Roadmap Completion"
            aria-valuenow={workspace.profile.learningProgress}
            aria-valuemin={0}
            aria-valuemax={100}
            className="h-2.5 w-full rounded-full bg-slate-900 overflow-hidden"
          >
            <div
              className="h-full rounded-full bg-gradient-to-r from-violet-600 to-indigo-400 transition-all duration-300"
              style={{ width: `${workspace.profile.learningProgress}%` }}
            />
          </div>
        </div>
      </section>

      {error && <ErrorBanner className="text-sm">{error}</ErrorBanner>}
      {warning && <WarningBanner>{warning}</WarningBanner>}

      {/* Level Filter Tabs */}
      <div
        role="group"
        aria-label="Filter roadmap by difficulty level"
        className="flex items-center gap-1 p-1 rounded-xl bg-slate-900 border border-slate-700 w-fit"
      >
        {(['All', 'Beginner', 'Intermediate', 'Advanced'] as const).map((lvl) => (
          <button
            key={lvl}
            type="button"
            aria-pressed={levelFilter === lvl}
            onClick={() => setLevelFilter(lvl)}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              levelFilter === lvl ? 'bg-violet-600 text-white' : 'text-slate-300 hover:text-white'
            }`}
          >
            {lvl === 'All' ? 'All Levels' : lvl}
          </button>
        ))}
      </div>

      {/* Roadmap Phases */}
      <div className="space-y-5">
        {visiblePhases.map((phase) => {
          const doneCount = phase.milestones.filter((m) => m.completed).length;
          const phasePct =
            phase.milestones.length > 0 ? Math.round((doneCount / phase.milestones.length) * 100) : 0;

          return (
            <section key={phase.id} className="surface-card rounded-2xl p-6">
              <div className="flex flex-wrap items-start justify-between gap-4 mb-3">
                <div>
                  <p className="font-mono text-xs text-violet-300 tabular-nums">
                    {phase.level} Level · Phase 0{phase.phaseNumber} · {phase.duration}
                  </p>
                  <h3 className="font-display text-xl font-bold text-white mt-0.5">{phase.title}</h3>
                </div>
                <div className="text-right font-mono text-xs tabular-nums">
                  <span className="text-white font-semibold">{phasePct}%</span>
                  <span className="text-slate-400"> ({doneCount}/{phase.milestones.length} done)</span>
                </div>
              </div>

              <p className="text-sm text-slate-300 mb-4">{phase.focusSummary}</p>

              {/* Recommended Languages & Technical Skills */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 py-3.5 border-y border-slate-800/80 mb-4 text-xs">
                <div>
                  <span className="text-slate-400 font-medium">Recommended Languages: </span>
                  <span className="text-slate-100">
                    {(phase.recommendedLanguages || []).join(' · ') || 'TypeScript · SQL'}
                  </span>
                </div>
                <div>
                  <span className="text-slate-400 font-medium">Technical Skills: </span>
                  <span className="text-slate-100">
                    {(phase.technicalSkills || []).join(' · ') || 'Core Architecture'}
                  </span>
                </div>
              </div>

              {/* Milestones + Free Resources */}
              <div className="divide-y divide-slate-800/80">
                {phase.milestones.map((ms) => {
                  const isBusy = busyId === ms.id;
                  return (
                    <div
                      key={ms.id}
                      className="py-4 first:pt-1 last:pb-1 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <button
                        type="button"
                        disabled={isBusy}
                        aria-pressed={ms.completed}
                        aria-label={`Toggle milestone ${ms.title}`}
                        onClick={() => void handleMilestoneClick(ms.id)}
                        className="flex items-start gap-3.5 text-left flex-1 min-w-0 cursor-pointer"
                      >
                        <span
                          aria-hidden="true"
                          className={`mt-0.5 h-5 w-5 rounded-md border flex items-center justify-center shrink-0 transition-colors ${
                            ms.completed
                              ? 'bg-emerald-500/20 border-emerald-400 text-emerald-300'
                              : 'border-slate-500 bg-slate-900 text-transparent hover:border-violet-400'
                          }`}
                        >
                          <Check className="h-3.5 w-3.5" />
                        </span>
                        <div className="min-w-0">
                          <p
                            className={`text-sm font-medium ${
                              ms.completed ? 'line-through text-slate-300' : 'text-white'
                            }`}
                          >
                            {ms.title}
                          </p>
                          <p className="text-xs text-slate-300 mt-1 flex flex-wrap items-center gap-2">
                            <span className="inline-flex items-center gap-1 text-violet-300">
                              <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
                              Free Resource: {ms.resource}
                            </span>
                          </p>
                        </div>
                      </button>

                      <div className="flex items-center gap-3 pl-8 sm:pl-0 shrink-0">
                        {ms.freeResourceUrl && (
                          <a
                            href={ms.freeResourceUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-700 px-2.5 py-1.5 text-xs font-medium text-slate-200 hover:border-violet-400/50 hover:text-white transition-colors"
                          >
                            Open Free Guide
                            <ExternalLink className="h-3 w-3" />
                          </a>
                        )}
                        <span className="inline-flex items-center gap-1 text-xs font-mono text-slate-400 whitespace-nowrap tabular-nums">
                          <Clock className="h-3.5 w-3.5" />
                          {ms.estimatedHours}h
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
