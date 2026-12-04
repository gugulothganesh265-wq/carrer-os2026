import { useCallback, useState, type FormEvent } from 'react';
import { Check, Copy, Download, Loader2, Sparkles } from 'lucide-react';
import type { GeneratedResume, StudentWorkspace } from '../../types';
import { ErrorBanner, WarningBanner } from '../common/StatusBanner';

interface ResumeBuilderTabProps {
  workspace: StudentWorkspace;
  targetRole: string;
  onChangeTargetRole: (role: string) => void;
  activeProjectsCount: number;
  generatedResume: GeneratedResume | null;
  onGeneratedResume: (resume: GeneratedResume) => void;
  onBuildResume: (payload: {
    targetRole: string;
    highlightNote?: string;
  }) => Promise<{ resume: GeneratedResume; warning?: string }>;
  onSendToAnalyzer: (plainText: string) => void;
}

export function ResumeBuilderTab({
  workspace,
  targetRole,
  onChangeTargetRole,
  activeProjectsCount,
  generatedResume,
  onGeneratedResume,
  onBuildResume,
  onSendToAnalyzer,
}: ResumeBuilderTabProps) {
  const [highlightNote, setHighlightNote] = useState(
    'Emphasize shipped full-stack portfolio projects, measurable performance metrics, and structured AI workflows.'
  );
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [warning, setWarning] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const handleBuildResume = useCallback(
    async (e: FormEvent) => {
      e.preventDefault();
      setError(null);
      setWarning(null);
      setLoading(true);
      try {
        const res = await onBuildResume({
          targetRole: targetRole.trim() || workspace.profile.careerGoal,
          highlightNote: highlightNote.trim(),
        });
        onGeneratedResume(res.resume);
        if (res.warning) {
          setWarning(res.warning);
        }
      } catch (err) {
        setError((err as Error).message || 'Could not generate tailored resume.');
      } finally {
        setLoading(false);
      }
    },
    [highlightNote, onBuildResume, onGeneratedResume, targetRole, workspace.profile.careerGoal]
  );

  const handleCopyPlainText = useCallback(async () => {
    if (!generatedResume?.plainTextResume) return;
    try {
      await navigator.clipboard.writeText(generatedResume.plainTextResume);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setError('Clipboard access was blocked by the browser. Use Download .txt instead.');
    }
  }, [generatedResume]);

  const handleDownloadTxt = useCallback(() => {
    if (!generatedResume?.plainTextResume) return;
    const blob = new Blob([generatedResume.plainTextResume], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${workspace.profile.name.toLowerCase().replace(/\s+/g, '-')}-ats-resume.txt`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  }, [generatedResume, workspace.profile.name]);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      <form onSubmit={(e) => void handleBuildResume(e)} className="lg:col-span-5 surface-card rounded-2xl p-6 space-y-4 h-fit">
        <div>
          <h3 className="font-display text-base font-semibold text-white">Build Tailored ATS Resume</h3>
          <p className="text-xs text-slate-300 mt-1">
            Compiles your verified profile skills, completed roadmap milestones, and shipped portfolio projects into a
            clean single-column ATS format.
          </p>
        </div>

        {error && <ErrorBanner>{error}</ErrorBanner>}
        {warning && <WarningBanner>{warning}</WarningBanner>}

        <div>
          <label htmlFor="builder-role" className="block text-xs font-medium text-slate-200 mb-1.5">
            Target Role
          </label>
          <input
            id="builder-role"
            type="text"
            value={targetRole}
            onChange={(e) => onChangeTargetRole(e.target.value)}
            className="w-full rounded-xl border border-slate-600 bg-[#0A0F1F] px-3.5 py-2.5 text-sm text-white focus:border-violet-400"
          />
        </div>

        <div>
          <label htmlFor="builder-note" className="block text-xs font-medium text-slate-200 mb-1.5">
            Recruiter Emphasis Note
          </label>
          <textarea
            id="builder-note"
            rows={4}
            value={highlightNote}
            onChange={(e) => setHighlightNote(e.target.value)}
            className="w-full rounded-xl border border-slate-600 bg-[#0A0F1F] px-3.5 py-2.5 text-xs text-slate-100 leading-relaxed focus:border-violet-400"
          />
        </div>

        <div className="pt-2 border-t border-slate-800/80 text-xs text-slate-400 space-y-1">
          <p className="text-slate-300 font-medium">Workspace Inputs Included:</p>
          <p>· Education: {workspace.profile.major} ({workspace.profile.graduationYear})</p>
          <p>· Top Skills: {workspace.profile.skills.slice(0, 4).map((s) => s.name).join(', ')}</p>
          <p>· Portfolio Projects: {activeProjectsCount} active/completed prioritized</p>
        </div>

        <button
          type="submit"
          disabled={loading}
          className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-violet-600 px-5 py-3 text-sm font-semibold text-white hover:bg-violet-500 transition-colors disabled:opacity-60 cursor-pointer"
        >
          {loading ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              Generating ATS Resume...
            </>
          ) : (
            <>
              <Sparkles className="h-4 w-4" aria-hidden="true" />
              Generate Tailored ATS Resume
            </>
          )}
        </button>
      </form>

      <div className="lg:col-span-7 space-y-4">
        {!generatedResume ? (
          <div className="surface-card rounded-2xl p-8 text-center">
            <p className="font-display text-lg font-semibold text-white">No resume generated yet</p>
            <p className="text-sm text-slate-400 mt-1 max-w-md mx-auto">
              Generate a structured, parser-safe ATS resume directly from your Career OS skills, milestones, and
              portfolio projects.
            </p>
          </div>
        ) : (
          <div className="surface-card rounded-2xl p-6 sm:p-7 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-800/80">
              <div>
                <p className="text-xs font-mono text-violet-300">
                  {generatedResume.isSampleFallback ? 'SAMPLE ATS DRAFT' : 'AI-TAILORED ATS DRAFT'} ·{' '}
                  {generatedResume.generatedAt}
                </p>
                <h3 className="font-display text-lg font-bold text-white mt-0.5">{generatedResume.headline}</h3>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => void handleCopyPlainText()}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 px-3 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-800/70 transition-colors cursor-pointer"
                >
                  {copied ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
                  {copied ? 'Copied' : 'Copy Text'}
                </button>
                <button
                  type="button"
                  onClick={handleDownloadTxt}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 px-3 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-800/70 transition-colors cursor-pointer"
                >
                  <Download className="h-3.5 w-3.5" />
                  Download .txt
                </button>
                <button
                  type="button"
                  onClick={() => onSendToAnalyzer(generatedResume.plainTextResume)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-violet-600/20 border border-violet-500/40 px-3 py-2 text-xs font-semibold text-violet-200 hover:bg-violet-600/30 transition-colors cursor-pointer"
                >
                  Run ATS Check
                </button>
              </div>
            </div>

            <div className="space-y-5 text-sm text-slate-200">
              <div>
                <p className="text-xs font-mono uppercase tracking-wider text-slate-400 mb-1">Summary</p>
                <p className="leading-relaxed text-slate-200">{generatedResume.summary}</p>
              </div>

              <div className="pt-4 border-t border-slate-800/80">
                <p className="text-xs font-mono uppercase tracking-wider text-slate-400 mb-1">Education</p>
                <p className="text-slate-100 font-medium">{generatedResume.educationLine}</p>
              </div>

              <div className="pt-4 border-t border-slate-800/80">
                <p className="text-xs font-mono uppercase tracking-wider text-slate-400 mb-2">Technical Skills</p>
                <div className="space-y-1.5 text-xs">
                  {generatedResume.skillsGroups.map((group) => (
                    <p key={group.label} className="text-slate-200">
                      <span className="font-semibold text-white">{group.label}:</span> {group.items.join(', ')}
                    </p>
                  ))}
                </div>
              </div>

              <div className="pt-4 border-t border-slate-800/80">
                <p className="text-xs font-mono uppercase tracking-wider text-slate-400 mb-2.5">
                  Engineering Projects
                </p>
                <div className="space-y-4">
                  {generatedResume.projects.map((proj) => (
                    <div key={proj.title}>
                      <div className="flex flex-wrap items-baseline justify-between gap-2">
                        <p className="font-semibold text-white">{proj.title}</p>
                        <span className="text-xs font-mono text-violet-300">{proj.techStack.join(' · ')}</span>
                      </div>
                      <ul className="mt-1.5 space-y-1 text-xs text-slate-300 list-disc pl-4">
                        {proj.bullets.map((bullet, idx) => (
                          <li key={idx}>{bullet}</li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </div>
              </div>

              {generatedResume.courseworkAndMilestones.length > 0 && (
                <div className="pt-4 border-t border-slate-800/80">
                  <p className="text-xs font-mono uppercase tracking-wider text-slate-400 mb-2">
                    Verified Coursework & Milestones
                  </p>
                  <ul className="space-y-1 text-xs text-slate-300 list-disc pl-4">
                    {generatedResume.courseworkAndMilestones.map((item) => (
                      <li key={item}>{item}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
