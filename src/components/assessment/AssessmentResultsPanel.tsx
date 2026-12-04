import { Check, CheckCircle2, Loader2 } from 'lucide-react';
import type { AssessmentResult } from '../../types';

interface AssessmentResultsPanelProps {
  result: AssessmentResult;
  activeCareerGoal: string;
  resultTab: 'cards' | 'compare';
  onChangeResultTab: (tab: 'cards' | 'compare') => void;
  selectingRole: string | null;
  onSelectGoal: (role: string) => void;
}

export function AssessmentResultsPanel({
  result,
  activeCareerGoal,
  resultTab,
  onChangeResultTab,
  selectingRole,
  onSelectGoal,
}: AssessmentResultsPanelProps) {
  return (
    <div className="space-y-5">
      {/* Diagnosis + Extracted Interests & Skills */}
      <div className="surface-card rounded-2xl p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-xs font-medium text-violet-300">
              {result.isSampleFallback ? 'Sample Assessment Output' : 'AI Assessment Diagnosis'}
            </p>
            <h3 className="font-display text-lg font-bold text-white mt-0.5">
              Profile Synthesis & Readiness
            </h3>
          </div>
          <span className="font-mono text-xs text-slate-300 tabular-nums">
            Updated {result.generatedAt} · Baseline {result.readinessScore}/100
          </span>
        </div>

        <p className="text-sm text-slate-300 leading-relaxed">{result.summary}</p>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5 pt-4 border-t border-slate-800/80 text-xs">
          <div>
            <p className="font-semibold text-slate-200 mb-1.5">Identified Interests</p>
            <p className="text-slate-300">{(result.identifiedInterests || []).join(' · ')}</p>
          </div>
          <div>
            <p className="font-semibold text-slate-200 mb-1.5">Identified Core Skills</p>
            <p className="text-slate-300">{(result.identifiedCoreSkills || []).join(' · ')}</p>
          </div>
        </div>
      </div>

      {/* Recommended Paths / Comparison Toggle */}
      <div className="surface-card rounded-2xl p-6">
        <div className="flex flex-wrap items-center justify-between gap-4 mb-5">
          <div>
            <h3 className="font-display text-lg font-bold text-white">Recommended Career Paths</h3>
            <p className="text-xs text-slate-400 mt-0.5">
              Compare compatibility, learning curve, and market outlook, then select your primary goal.
            </p>
          </div>

          <div
            role="tablist"
            aria-label="Career path results view"
            className="flex items-center gap-1 p-1 rounded-xl bg-slate-900 border border-slate-700"
          >
            <button
              type="button"
              role="tab"
              aria-selected={resultTab === 'cards'}
              onClick={() => onChangeResultTab('cards')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                resultTab === 'cards' ? 'bg-violet-600 text-white' : 'text-slate-300 hover:text-white'
              }`}
            >
              Path Cards
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={resultTab === 'compare'}
              onClick={() => onChangeResultTab('compare')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                resultTab === 'compare' ? 'bg-violet-600 text-white' : 'text-slate-300 hover:text-white'
              }`}
            >
              Career Path Comparison
            </button>
          </div>
        </div>

        {resultTab === 'cards' ? (
          <div className="divide-y divide-slate-800/80">
            {result.recommendedRoles.map((role) => {
              const isCurrent = activeCareerGoal.toLowerCase() === role.role.toLowerCase();
              const busy = selectingRole === role.role;
              return (
                <div
                  key={role.role}
                  className="py-5 first:pt-0 last:pb-0 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                >
                  <div className="max-w-2xl">
                    <div className="flex flex-wrap items-center gap-2.5 mb-1">
                      <h4 className="font-display text-base font-bold text-white">{role.role}</h4>
                      <span className="font-mono text-xs font-semibold text-violet-300 tabular-nums">
                        {role.fitScore}% Compatibility
                      </span>
                      {isCurrent && (
                        <span className="text-xs font-semibold text-emerald-300">· Active Goal</span>
                      )}
                    </div>
                    <p className="text-xs text-slate-300 mb-2">
                      {role.salaryBand} · {role.demandOutlook} · {role.timeToJobReady} · {role.learningDifficulty}
                    </p>
                    <p className="text-sm text-slate-200 mb-2">{role.rationale}</p>
                    <p className="text-xs text-slate-300">
                      Key Skills: <span className="text-white">{(role.keySkills || []).join(' · ')}</span>
                    </p>
                  </div>

                  <button
                    type="button"
                    disabled={Boolean(selectingRole)}
                    onClick={() => onSelectGoal(role.role)}
                    className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      isCurrent
                        ? 'border border-emerald-400/50 bg-emerald-500/15 text-emerald-200 hover:bg-emerald-500/25'
                        : 'bg-violet-600 text-white hover:bg-violet-500'
                    } disabled:opacity-60`}
                  >
                    {busy ? (
                      <>
                        <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                        Building Roadmap...
                      </>
                    ) : isCurrent ? (
                      <>
                        <Check className="h-3.5 w-3.5" aria-hidden="true" />
                        Rebuild Roadmap for Goal
                      </>
                    ) : (
                      'Select Goal & Build Roadmap'
                    )}
                  </button>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <caption className="sr-only">
                Career path comparison across compatibility score, time to ready, difficulty, demand outlook, and compensation
              </caption>
              <thead>
                <tr className="border-b border-slate-700 text-slate-300">
                  <th scope="col" className="py-3 pr-4 font-semibold">Career Path</th>
                  <th scope="col" className="py-3 px-4 font-semibold text-right">Compatibility</th>
                  <th scope="col" className="py-3 px-4 font-semibold">Time to Ready</th>
                  <th scope="col" className="py-3 px-4 font-semibold">Difficulty</th>
                  <th scope="col" className="py-3 px-4 font-semibold">Demand Outlook</th>
                  <th scope="col" className="py-3 px-4 font-semibold">Compensation</th>
                  <th scope="col" className="py-3 pl-4 font-semibold text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/80">
                {result.recommendedRoles.map((role) => {
                  const isCurrent = activeCareerGoal.toLowerCase() === role.role.toLowerCase();
                  const busy = selectingRole === role.role;
                  return (
                    <tr key={role.role} className="hover:bg-slate-800/25">
                      <td className="py-3.5 pr-4">
                        <p className="font-semibold text-white">{role.role}</p>
                        <p className="text-slate-400 mt-0.5">{(role.keySkills || []).slice(0, 4).join(' · ')}</p>
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono font-semibold text-violet-300 tabular-nums">
                        {role.fitScore}%
                      </td>
                      <td className="py-3.5 px-4 text-slate-200 whitespace-nowrap">{role.timeToJobReady}</td>
                      <td className="py-3.5 px-4 text-slate-200 whitespace-nowrap">{role.learningDifficulty}</td>
                      <td className="py-3.5 px-4 text-emerald-300 whitespace-nowrap">{role.demandOutlook}</td>
                      <td className="py-3.5 px-4 text-slate-300">{role.salaryBand}</td>
                      <td className="py-3.5 pl-4 text-right">
                        <button
                          type="button"
                          disabled={Boolean(selectingRole)}
                          onClick={() => onSelectGoal(role.role)}
                          className="rounded-lg bg-violet-600 hover:bg-violet-500 px-3 py-1.5 text-xs font-semibold text-white whitespace-nowrap cursor-pointer disabled:opacity-60"
                        >
                          {busy ? 'Saving...' : isCurrent ? 'Active Goal' : 'Select Goal'}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Strengths & Focus Areas */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <div className="surface-card rounded-2xl p-6">
          <h4 className="font-display text-sm font-semibold text-white mb-3">Strengths Highlighted</h4>
          <ul className="space-y-2.5 text-sm text-slate-300">
            {result.strengths.map((item) => (
              <li key={item} className="flex items-start gap-2">
                <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0 mt-0.5" aria-hidden="true" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="surface-card rounded-2xl p-6">
          <h4 className="font-display text-sm font-semibold text-white mb-3">Priority Growth Focus Areas</h4>
          <ul className="space-y-2.5 text-sm text-slate-300">
            {result.focusAreas.map((item) => (
              <li key={item} className="flex items-start gap-2">
                <span className="font-mono text-xs text-amber-300 mt-0.5" aria-hidden="true">→</span>
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}
