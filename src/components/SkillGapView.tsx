import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { ArrowRight, BarChart3, Loader2, Sparkles } from 'lucide-react';
import { ErrorBanner, WarningBanner } from './common/StatusBanner';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { AppRoute, StudentWorkspace } from '../types';

interface SkillGapViewProps {
  workspace: StudentWorkspace;
  onAnalyzeSkillGaps: (payload: {
    targetRole: string;
    skills: { name: string; level: number }[];
  }) => Promise<{ warning?: string }>;
  onNavigate: (route: AppRoute) => void;
}

export function SkillGapView({ workspace, onAnalyzeSkillGaps, onNavigate }: SkillGapViewProps) {
  const [targetRole, setTargetRole] = useState(workspace.profile.careerGoal);
  const [chartType, setChartType] = useState<'bar' | 'radar'>('radar');
  const [priorityFilter, setPriorityFilter] = useState<'All' | 'High' | 'Medium' | 'Low'>('All');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [warning, setWarning] = useState<string | null>(null);

  useEffect(() => {
    setTargetRole(workspace.profile.careerGoal);
  }, [workspace.profile.careerGoal]);

  const handleAnalyze = useCallback(
    async (e: FormEvent) => {
      e.preventDefault();
      setError(null);
      setWarning(null);
      setLoading(true);
      try {
        const res = await onAnalyzeSkillGaps({
          targetRole: targetRole.trim() || workspace.profile.careerGoal,
          skills: workspace.profile.skills.map((s) => ({ name: s.name, level: s.level })),
        });
        if (res.warning) {
          setWarning(res.warning);
        }
      } catch (err) {
        setError((err as Error).message || 'Could not run Skill Gap Analyzer.');
      } finally {
        setLoading(false);
      }
    },
    [onAnalyzeSkillGaps, targetRole, workspace.profile.careerGoal, workspace.profile.skills]
  );

  const orderedGaps = useMemo(
    () => [...workspace.skillGaps].sort((a, b) => (a.learningOrder ?? 99) - (b.learningOrder ?? 99)),
    [workspace.skillGaps]
  );

  const filteredGaps = useMemo(
    () => orderedGaps.filter((g) => (priorityFilter === 'All' ? true : g.priority === priorityFilter)),
    [orderedGaps, priorityFilter]
  );

  const { missingSkills, highPriorityCount, totalWeeks, avgMatchPct } = useMemo(() => {
    const missing = orderedGaps.filter((g) => g.missing || g.currentLevel < 40);
    const highCount = orderedGaps.filter((g) => g.priority === 'High').length;
    const weeks = orderedGaps.reduce((sum, g) => sum + (g.estimatedWeeks ?? 2), 0);
    const match =
      orderedGaps.length > 0
        ? Math.round(
            orderedGaps.reduce(
              (sum, g) => sum + Math.min(100, (g.currentLevel / Math.max(1, g.targetLevel)) * 100),
              0
            ) / orderedGaps.length
          )
        : 0;
    return { missingSkills: missing, highPriorityCount: highCount, totalWeeks: weeks, avgMatchPct: match };
  }, [orderedGaps]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="surface-card-accent rounded-2xl p-6 sm:p-7 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
        <div>
          <div className="flex items-center gap-2 text-violet-300 mb-2">
            <BarChart3 className="h-5 w-5" />
            <span className="text-xs font-semibold">Module 3 · AI Skill Gap Analyzer</span>
          </div>
          <h2 className="font-display text-2xl font-bold text-white">
            Skill Gap Diagnostics for {workspace.profile.careerGoal}
          </h2>
          <p className="text-sm text-slate-300 mt-1 max-w-2xl">
            Compares your current skill matrix against target hiring requirements to surface missing competencies and
            your prioritized learning sequence.
          </p>
          <p className="text-xs font-mono text-slate-400 mt-2">
            Synced Profile Skills:{' '}
            {workspace.profile.skills.map((s) => `${s.name} (${s.level}%)`).join(' · ') || 'None added yet'}
          </p>
        </div>

        <form onSubmit={(e) => void handleAnalyze(e)} className="flex flex-wrap items-center gap-3 shrink-0">
          <input
            aria-label="Target Role for Skill Analysis"
            type="text"
            value={targetRole}
            onChange={(e) => setTargetRole(e.target.value)}
            className="w-60 rounded-xl border border-slate-600 bg-[#0A0F1F] px-3.5 py-2.5 text-xs text-white focus:border-violet-400"
          />
          <button
            type="submit"
            disabled={loading}
            className="inline-flex items-center gap-2 rounded-xl bg-violet-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-violet-500 transition-colors disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer"
          >
            {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" /> : <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />}
            Analyze Skill Gaps
          </button>
        </form>
      </div>

      {/* Summary Strip */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="surface-card rounded-2xl p-5">
          <p className="text-xs text-slate-400">Role Skill Alignment</p>
          <p className="font-display text-2xl font-bold text-white tabular-nums mt-1">{avgMatchPct}%</p>
        </div>
        <div className="surface-card rounded-2xl p-5">
          <p className="text-xs text-slate-400">Missing / Below-Bar Skills</p>
          <p className="font-display text-2xl font-bold text-amber-300 tabular-nums mt-1">
            {missingSkills.length}
          </p>
        </div>
        <div className="surface-card rounded-2xl p-5">
          <p className="text-xs text-slate-400">High-Priority Gaps</p>
          <p className="font-display text-2xl font-bold text-violet-300 tabular-nums mt-1">
            {highPriorityCount}
          </p>
        </div>
        <div className="surface-card rounded-2xl p-5">
          <p className="text-xs text-slate-400">Est. Study Horizon</p>
          <p className="font-display text-2xl font-bold text-white tabular-nums mt-1">{totalWeeks} wks</p>
        </div>
      </section>

      {error && <ErrorBanner className="text-sm">{error}</ErrorBanner>}
      {warning && <WarningBanner>{warning}</WarningBanner>}

      {/* Recharts Interactive Radar / Bar Visualization */}
      <section className="surface-card rounded-2xl p-6">
        <div className="flex flex-wrap items-center justify-between gap-4 mb-5">
          <div>
            <h3 className="font-display text-base font-semibold text-white">Skill Readiness Visualization</h3>
            <p className="text-xs text-slate-300 mt-0.5">
              Compare current proficiency against target role benchmarks
              {chartType === 'radar' && filteredGaps.length > 0 && filteredGaps.length < 3
                ? ' (showing bar view for fewer than 3 skills)'
                : ''}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div
              role="group"
              aria-label="Chart visualization mode"
              className="flex items-center gap-1 p-1 rounded-xl bg-slate-900 border border-slate-700"
            >
              <button
                type="button"
                aria-pressed={chartType === 'radar'}
                onClick={() => setChartType('radar')}
                className={`px-3 py-1 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                  chartType === 'radar' ? 'bg-violet-600 text-white' : 'text-slate-300 hover:text-white'
                }`}
              >
                Radar Chart
              </button>
              <button
                type="button"
                aria-pressed={chartType === 'bar'}
                onClick={() => setChartType('bar')}
                className={`px-3 py-1 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                  chartType === 'bar' ? 'bg-violet-600 text-white' : 'text-slate-300 hover:text-white'
                }`}
              >
                Bar Chart
              </button>
            </div>

            <div
              role="group"
              aria-label="Filter skills by priority"
              className="flex items-center gap-1 p-1 rounded-xl bg-slate-900 border border-slate-700"
            >
              {(['All', 'High', 'Medium', 'Low'] as const).map((level) => (
                <button
                  key={level}
                  type="button"
                  aria-pressed={priorityFilter === level}
                  onClick={() => setPriorityFilter(level)}
                  className={`px-3 py-1 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                    priorityFilter === level ? 'bg-violet-600 text-white' : 'text-slate-300 hover:text-white'
                  }`}
                >
                  {level}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div role="region" aria-label="Skill Readiness Chart" className="h-80 w-full">
          {filteredGaps.length === 0 ? (
            <div className="h-full flex items-center justify-center text-sm text-slate-300">
              No skill gaps match the selected priority filter. Switch to All to inspect the full skill radar.
            </div>
          ) : (
            <>
              <ResponsiveContainer width="100%" height="100%">
                {chartType === 'radar' && filteredGaps.length >= 3 ? (
                  <RadarChart data={filteredGaps} outerRadius="74%">
                    <PolarGrid stroke="rgba(148,163,184,0.22)" />
                    <PolarAngleAxis dataKey="skill" stroke="#E2E8F0" fontSize={11} />
                    <PolarRadiusAxis angle={30} domain={[0, 100]} stroke="#94A3B8" fontSize={10} />
                    <Radar
                      name="Target Role Bar"
                      dataKey="targetLevel"
                      stroke="#94A3B8"
                      fill="#475569"
                      fillOpacity={0.28}
                    />
                    <Radar
                      name="Your Current Level"
                      dataKey="currentLevel"
                      stroke="#8B5CF6"
                      fill="#8B5CF6"
                      fillOpacity={0.45}
                    />
                    <Legend wrapperStyle={{ fontSize: '12px' }} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#0F172A',
                        border: '1px solid rgba(139,92,246,0.35)',
                        borderRadius: '12px',
                        fontSize: '12px',
                        color: '#F8FAFC',
                      }}
                    />
                  </RadarChart>
                ) : (
                  <BarChart data={filteredGaps} margin={{ top: 8, right: 16, left: -12, bottom: 4 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.16)" vertical={false} />
                    <XAxis dataKey="skill" stroke="#CBD5E1" fontSize={11} tickLine={false} axisLine={false} />
                    <YAxis stroke="#94A3B8" fontSize={12} tickLine={false} axisLine={false} domain={[0, 100]} unit="%" />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#0F172A',
                        border: '1px solid rgba(139,92,246,0.35)',
                        borderRadius: '12px',
                        fontSize: '12px',
                        color: '#F8FAFC',
                      }}
                    />
                    <Legend wrapperStyle={{ fontSize: '12px' }} />
                    <Bar dataKey="currentLevel" name="Your Current Level" fill="#8B5CF6" radius={[6, 6, 0, 0]} />
                    <Bar dataKey="targetLevel" name="Target Role Bar" fill="#475569" radius={[6, 6, 0, 0]} />
                  </BarChart>
                )}
              </ResponsiveContainer>
              <table className="sr-only">
                <caption>Current skill levels compared against target role requirements</caption>
                <thead>
                  <tr>
                    <th scope="col">Skill</th>
                    <th scope="col">Current Level</th>
                    <th scope="col">Target Level</th>
                    <th scope="col">Priority</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredGaps.map((g) => (
                    <tr key={g.skill}>
                      <td>{g.skill}</td>
                      <td>{g.currentLevel}%</td>
                      <td>{g.targetLevel}%</td>
                      <td>{g.priority}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </>
          )}
        </div>
      </section>

      {/* Missing Skills + Prioritized Learning Queue */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-4 surface-card rounded-2xl p-6 flex flex-col justify-between">
          <div>
            <h3 className="font-display text-base font-semibold text-white mb-1">Missing Skills Identified</h3>
            <p className="text-xs text-slate-400 mb-4">
              Required competencies absent or below baseline threshold (&lt; 40%)
            </p>

            {missingSkills.length === 0 ? (
              <p className="text-sm text-emerald-300">
                No completely missing core skills detected—focus on raising existing skills to target levels.
              </p>
            ) : (
              <div className="divide-y divide-slate-800/80">
                {missingSkills.map((item) => (
                  <div key={item.skill} className="py-3 first:pt-0 last:pb-0">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-sm font-semibold text-white">{item.skill}</p>
                      <span className="font-mono text-xs text-amber-300 tabular-nums">
                        {item.currentLevel}% → {item.targetLevel}%
                      </span>
                    </div>
                    <p className="text-xs text-slate-400 mt-0.5">
                      {item.category} · Est. {item.estimatedWeeks ?? 2} wks
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="pt-5 mt-5 border-t border-slate-800/80 space-y-2">
            <button
              type="button"
              onClick={() => onNavigate('projects')}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-violet-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-violet-500 transition-colors cursor-pointer"
            >
              Build Projects to Close Gaps
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => onNavigate('profile')}
              className="w-full rounded-xl border border-slate-700 px-4 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-800/70 transition-colors cursor-pointer"
            >
              Update Self-Rated Skills
            </button>
          </div>
        </div>

        <div className="lg:col-span-8 surface-card rounded-2xl p-6">
          <h3 className="font-display text-base font-semibold text-white mb-1">
            What to Learn Next (Priority Order)
          </h3>
          <p className="text-xs text-slate-400 mb-4">
            Sequenced from highest readiness impact to final polish
          </p>

          <div className="divide-y divide-slate-800/80">
            {filteredGaps.map((gap, index) => {
              const delta = Math.max(0, gap.targetLevel - gap.currentLevel);
              return (
                <div
                  key={gap.skill}
                  className="py-4 first:pt-0 last:pb-0 flex flex-col md:flex-row md:items-center justify-between gap-4"
                >
                  <div className="max-w-xl">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400 mb-1">
                      <span className="font-mono font-semibold text-violet-300 tabular-nums">
                        #{gap.learningOrder ?? index + 1}
                      </span>
                      <span className="font-semibold text-white text-sm">{gap.skill}</span>
                      <span aria-hidden="true">·</span>
                      <span>{gap.category}</span>
                      <span aria-hidden="true">·</span>
                      <span
                        className={
                          gap.priority === 'High'
                            ? 'text-amber-300 font-semibold'
                            : gap.priority === 'Medium'
                              ? 'text-violet-300 font-semibold'
                              : 'text-emerald-400 font-semibold'
                        }
                      >
                        {gap.priority} Priority
                      </span>
                      {gap.missing && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="text-rose-300 font-medium">Missing Skill</span>
                        </>
                      )}
                    </div>
                    <p className="text-sm text-slate-300">{gap.actionTip}</p>
                  </div>

                  <div className="text-left md:text-right font-mono tabular-nums shrink-0">
                    <p className="text-sm font-semibold text-white">
                      {gap.currentLevel}% / {gap.targetLevel}%
                    </p>
                    <p className="text-xs text-slate-400">
                      Gap: -{delta} pts · ~{gap.estimatedWeeks ?? 2}w
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>
    </div>
  );
}
