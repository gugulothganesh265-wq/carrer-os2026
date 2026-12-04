import { useCallback, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { CheckCircle2, Loader2, Sparkles, Upload } from 'lucide-react';
import type { ResumeReviewResult } from '../../types';
import { ErrorBanner, WarningBanner } from '../common/StatusBanner';

const MAX_UPLOAD_BYTES = 1024 * 1024;
const ALLOWED_TEXT_EXT = new Set(['txt', 'md', 'json', 'csv', 'rtf']);

interface ResumeAnalyzerTabProps {
  targetRole: string;
  onChangeTargetRole: (role: string) => void;
  defaultCareerGoal: string;
  resumeText: string;
  onChangeResumeText: (text: string) => void;
  uploadedFileName: string | null;
  onChangeUploadedFileName: (name: string | null) => void;
  onReviewResume: (payload: {
    targetRole: string;
    resumeText: string;
  }) => Promise<{ review: ResumeReviewResult; warning?: string }>;
}

export function ResumeAnalyzerTab({
  targetRole,
  onChangeTargetRole,
  defaultCareerGoal,
  resumeText,
  onChangeResumeText,
  uploadedFileName,
  onChangeUploadedFileName,
  onReviewResume,
}: ResumeAnalyzerTabProps) {
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [warning, setWarning] = useState<string | null>(null);
  const [review, setReview] = useState<ResumeReviewResult | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleFileUpload = useCallback(
    async (e: ChangeEvent<HTMLInputElement>) => {
      setUploadError(null);
      const file = e.target.files?.[0];
      if (!file) return;

      if (file.size > MAX_UPLOAD_BYTES) {
        setUploadError('File exceeds 1 MB limit. Upload a plain text or markdown resume under 1 MB.');
        e.target.value = '';
        return;
      }

      const ext = file.name.split('.').pop()?.toLowerCase() || '';
      if (!ALLOWED_TEXT_EXT.has(ext) && !file.type.startsWith('text/')) {
        setUploadError(
          `".${ext || 'binary'}" files cannot be read directly in-browser. Export your resume as .txt or .md, or paste its text below.`
        );
        e.target.value = '';
        return;
      }

      try {
        const content = await file.text();
        if (content.trim().length < 40) {
          setUploadError('The uploaded file has fewer than 40 characters. Choose a fuller resume draft.');
          return;
        }
        onChangeResumeText(content.slice(0, 6000));
        onChangeUploadedFileName(file.name);
        setError(null);
      } catch {
        setUploadError('Could not read the selected file.');
      } finally {
        e.target.value = '';
      }
    },
    [onChangeResumeText, onChangeUploadedFileName]
  );

  const handleResumeSubmit = useCallback(
    async (e: FormEvent) => {
      e.preventDefault();
      setError(null);
      setWarning(null);
      if (resumeText.trim().length < 40) {
        setError('Paste at least 40 characters of resume text or upload a .txt/.md resume file.');
        return;
      }
      setLoading(true);
      try {
        const res = await onReviewResume({
          targetRole: targetRole.trim() || defaultCareerGoal,
          resumeText: resumeText.trim().slice(0, 6000),
        });
        setReview(res.review);
        if (res.warning) {
          setWarning(res.warning);
        }
      } catch (err) {
        setError((err as Error).message || 'Could not analyze resume.');
      } finally {
        setLoading(false);
      }
    },
    [defaultCareerGoal, onReviewResume, resumeText, targetRole]
  );

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      <form noValidate onSubmit={(e) => void handleResumeSubmit(e)} className="lg:col-span-6 surface-card rounded-2xl p-6 space-y-4">
        {error && <ErrorBanner>{error}</ErrorBanner>}
        {uploadError && <ErrorBanner>{uploadError}</ErrorBanner>}
        {warning && <WarningBanner>{warning}</WarningBanner>}

        <div>
          <label htmlFor="res-role" className="block text-xs font-medium text-slate-200 mb-1.5">
            Target Role
          </label>
          <input
            id="res-role"
            type="text"
            value={targetRole}
            onChange={(e) => onChangeTargetRole(e.target.value)}
            className="w-full rounded-xl border border-slate-600 bg-[#0A0F1F] px-3.5 py-2.5 text-sm text-white focus:border-violet-400"
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-700 bg-[#0A0F1F] px-3.5 py-2.5">
          <div className="min-w-0">
            <p className="text-xs font-medium text-slate-100">Upload Resume File (.txt, .md, .json)</p>
            <p className="text-[11px] text-slate-300 truncate">
              {uploadedFileName ? `Loaded: ${uploadedFileName}` : 'Max 1 MB plain-text resume or paste below'}
            </p>
          </div>
          <input
            ref={fileInputRef}
            aria-label="Upload resume file"
            type="file"
            accept=".txt,.md,.json,.csv,.rtf,text/plain,text/markdown"
            onChange={(e) => void handleFileUpload(e)}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-600 px-3 py-1.5 text-xs font-semibold text-slate-100 hover:bg-slate-800/70 transition-colors shrink-0 cursor-pointer"
          >
            <Upload className="h-3.5 w-3.5 text-violet-300" aria-hidden="true" />
            Upload File
          </button>
        </div>

        <div>
          <label htmlFor="res-text" className="block text-xs font-medium text-slate-200 mb-1.5">
            Resume Text (Paste or Loaded from File)
          </label>
          <textarea
            id="res-text"
            rows={11}
            maxLength={6000}
            value={resumeText}
            onChange={(e) => onChangeResumeText(e.target.value)}
            className="w-full rounded-xl border border-slate-600 bg-[#0A0F1F] px-3.5 py-3 text-xs font-mono text-slate-100 leading-relaxed focus:border-violet-400"
          />
        </div>

        <button
          type="submit"
          disabled={loading}
          className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-violet-600 px-5 py-3 text-sm font-semibold text-white hover:bg-violet-500 transition-colors disabled:opacity-60 cursor-pointer"
        >
          {loading ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              Auditing Resume...
            </>
          ) : (
            <>
              <Sparkles className="h-4 w-4" aria-hidden="true" />
              Analyze ATS Score & Missing Keywords
            </>
          )}
        </button>
      </form>

      <div className="lg:col-span-6 space-y-5">
        {!review ? (
          <div className="surface-card rounded-2xl p-8 text-center">
            <p className="font-display text-lg font-semibold text-white">Ready to analyze your resume</p>
            <p className="text-sm text-slate-400 mt-1">
              Paste your resume or upload a `.txt` / `.md` file on the left to inspect ATS alignment, missing keywords,
              and impact-driven bullet rewrites.
            </p>
          </div>
        ) : (
          <>
            <div className="surface-card rounded-2xl p-6 space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs font-mono text-slate-400">
                    {review.isSampleFallback ? 'SAMPLE ATS ANALYSIS' : 'AI ATS ANALYSIS'}
                  </p>
                  <h3 className="font-display text-base font-semibold text-white">ATS Alignment Score</h3>
                </div>
                <span className="font-mono text-3xl font-bold text-violet-300 tabular-nums">
                  {review.atsScore} / 100
                </span>
              </div>
              <p className="text-sm text-slate-300 leading-relaxed">{review.summaryFeedback}</p>

              {review.missingKeywords && review.missingKeywords.length > 0 && (
                <div className="pt-4 border-t border-slate-800/80">
                  <h4 className="font-display text-xs font-semibold uppercase tracking-wider text-amber-300 mb-2">
                    Missing High-Signal Keywords for {targetRole}
                  </h4>
                  <div className="flex flex-wrap gap-2">
                    {review.missingKeywords.map((kw) => (
                      <span
                        key={kw}
                        className="rounded-lg border border-amber-500/35 bg-amber-950/30 px-2.5 py-1 text-xs font-mono text-amber-200"
                      >
                        + {kw}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="surface-card rounded-2xl p-6 grid grid-cols-1 sm:grid-cols-2 gap-5">
              <div>
                <h4 className="font-display text-sm font-semibold text-white mb-2.5">Strengths</h4>
                <ul className="space-y-2 text-xs text-slate-300">
                  {review.strengths.map((s) => (
                    <li key={s} className="flex items-start gap-2">
                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400 shrink-0 mt-0.5" aria-hidden="true" />
                      <span>{s}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <div>
                <h4 className="font-display text-sm font-semibold text-white mb-2.5">Actionable Improvements</h4>
                <ul className="space-y-2 text-xs text-slate-300">
                  {review.improvements.map((imp) => (
                    <li key={imp} className="flex items-start gap-2">
                      <span className="font-mono text-amber-300" aria-hidden="true">→</span>
                      <span>{imp}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            <div className="surface-card rounded-2xl p-6">
              <h4 className="font-display text-sm font-semibold text-white mb-3">Rewritten Impact Bullets</h4>
              <div className="divide-y divide-slate-800/80">
                {review.rewrittenBullets.map((b, idx) => (
                  <div key={idx} className="py-3 first:pt-0 last:pb-0 space-y-1.5 text-xs">
                    <p className="text-slate-400 line-through">{b.original}</p>
                    <p className="text-emerald-300 font-medium">{b.improved}</p>
                  </div>
                ))}
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
