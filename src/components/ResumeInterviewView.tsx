import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Download,
  FileText,
  HelpCircle,
  Loader2,
  Mic,
  Pause,
  Play,
  RotateCcw,
  Sparkles,
  Upload,
} from 'lucide-react';
import type {
  GeneratedResume,
  InterviewFeedback,
  InterviewQuestionPack,
  ResumeReviewResult,
  StudentWorkspace,
} from '../types';

interface ResumeInterviewViewProps {
  workspace: StudentWorkspace;
  onBuildResume: (payload: {
    targetRole: string;
    highlightNote?: string;
  }) => Promise<{ resume: GeneratedResume; warning?: string }>;
  onReviewResume: (payload: {
    targetRole: string;
    resumeText: string;
  }) => Promise<{ review: ResumeReviewResult; warning?: string }>;
  onGenerateQuestions: (payload: {
    targetRole: string;
    focusArea: string;
  }) => Promise<{ pack: InterviewQuestionPack; warning?: string }>;
  onEvaluateAnswer: (payload: {
    question: string;
    answer: string;
    targetRole: string;
  }) => Promise<{ feedback: InterviewFeedback; warning?: string }>;
}

const SAMPLE_RESUME = `Ananya Sharma — B.S. Computer Science & AI (2027)
Experience:
- Software Engineering Fellow, Campus AI Lab (May 2026 – Aug 2026): Built a React and Express workflow portal used by 180+ students. Integrated PostgreSQL queries and reduced page load latency.
- Hackathon Lead, TreeHacks Prototype: Created a TypeScript code review assistant using LLM structured JSON output.
Skills: TypeScript, React, Node.js, Express, PostgreSQL, Tailwind CSS, Git`;

const MAX_UPLOAD_BYTES = 1024 * 1024;
const ALLOWED_TEXT_EXT = new Set(['txt', 'md', 'json', 'csv', 'rtf']);

export function ResumeInterviewView({
  workspace,
  onBuildResume,
  onReviewResume,
  onGenerateQuestions,
  onEvaluateAnswer,
}: ResumeInterviewViewProps) {
  const [activeTab, setActiveTab] = useState<'builder' | 'analyzer' | 'interview'>('builder');
  const [targetRole, setTargetRole] = useState(workspace.profile.careerGoal);

  // Builder state
  const [highlightNote, setHighlightNote] = useState(
    'Emphasize shipped full-stack portfolio projects, measurable performance metrics, and structured AI workflows.'
  );
  const [builderLoading, setBuilderLoading] = useState(false);
  const [builderError, setBuilderError] = useState<string | null>(null);
  const [builderWarning, setBuilderWarning] = useState<string | null>(null);
  const [generatedResume, setGeneratedResume] = useState<GeneratedResume | null>(
    workspace.lastGeneratedResume ?? null
  );
  const [copied, setCopied] = useState(false);

  // Analyzer state
  const [resumeText, setResumeText] = useState(workspace.lastGeneratedResume?.plainTextResume || SAMPLE_RESUME);
  const [uploadedFileName, setUploadedFileName] = useState<string | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [resumeLoading, setResumeLoading] = useState(false);
  const [resumeError, setResumeError] = useState<string | null>(null);
  const [resumeWarning, setResumeWarning] = useState<string | null>(null);
  const [review, setReview] = useState<ResumeReviewResult | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Interview state
  const [focusArea, setFocusArea] = useState('Full-Stack Architecture, React & Behavioral');
  const [packLoading, setPackLoading] = useState(false);
  const [packError, setPackError] = useState<string | null>(null);
  const [packWarning, setPackWarning] = useState<string | null>(null);
  const [questionPack, setQuestionPack] = useState<InterviewQuestionPack | null>(null);
  const [selectedQuestion, setSelectedQuestion] = useState<string>(
    'Tell me about a time you debugged a challenging performance or architecture bottleneck in a full-stack project.'
  );
  const [selectedHint, setSelectedHint] = useState<string>(
    'Structure with STAR: state the symptom and metrics, diagnostic tools used, trade-off made, and final measured gain.'
  );
  const [showHint, setShowHint] = useState(false);
  const [answerText, setAnswerText] = useState('');
  const [evalLoading, setEvalLoading] = useState(false);
  const [evalError, setEvalError] = useState<string | null>(null);
  const [evalWarning, setEvalWarning] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<InterviewFeedback | null>(null);

  // Practice timer state
  const [timerRunning, setTimerRunning] = useState(false);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);

  useEffect(() => {
    setTargetRole(workspace.profile.careerGoal);
  }, [workspace.profile.careerGoal]);

  useEffect(() => {
    if (!timerRunning) return;
    const id = window.setInterval(() => {
      setElapsedSeconds((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(id);
  }, [timerRunning]);

  const formatTimer = (totalSec: number) => {
    const mins = Math.floor(totalSec / 60)
      .toString()
      .padStart(2, '0');
    const secs = (totalSec % 60).toString().padStart(2, '0');
    return `${mins}:${secs}`;
  };

  const activeProjectsCount = workspace.projects.filter(
    (p) => p.status === 'completed' || p.status === 'in_progress'
  ).length;
  const completedMilestonesCount = workspace.roadmap.flatMap((p) => p.milestones).filter((m) => m.completed).length;

  const handleBuildResume = async (e: FormEvent) => {
    e.preventDefault();
    setBuilderError(null);
    setBuilderWarning(null);
    setBuilderLoading(true);
    try {
      const res = await onBuildResume({
        targetRole: targetRole.trim() || workspace.profile.careerGoal,
        highlightNote: highlightNote.trim(),
      });
      setGeneratedResume(res.resume);
      if (res.warning) {
        setBuilderWarning(res.warning);
      }
    } catch (err) {
      setBuilderError((err as Error).message || 'Could not generate tailored resume.');
    } finally {
      setBuilderLoading(false);
    }
  };

  const handleCopyPlainText = async () => {
    if (!generatedResume?.plainTextResume) return;
    try {
      await navigator.clipboard.writeText(generatedResume.plainTextResume);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setBuilderError('Clipboard access was blocked by the browser. Use Download .txt instead.');
    }
  };

  const handleDownloadTxt = () => {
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
  };

  const handleAnalyzeGenerated = () => {
    if (!generatedResume?.plainTextResume) return;
    setResumeText(generatedResume.plainTextResume);
    setUploadedFileName('Generated ATS Draft');
    setUploadError(null);
    setActiveTab('analyzer');
  };

  const handleFileUpload = async (e: ChangeEvent<HTMLInputElement>) => {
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
      setResumeText(content.slice(0, 6000));
      setUploadedFileName(file.name);
      setResumeError(null);
    } catch {
      setUploadError('Could not read the selected file.');
    } finally {
      e.target.value = '';
    }
  };

  const handleResumeSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setResumeError(null);
    setResumeWarning(null);
    if (resumeText.trim().length < 40) {
      setResumeError('Paste at least 40 characters of resume text or upload a .txt/.md resume file.');
      return;
    }
    setResumeLoading(true);
    try {
      const res = await onReviewResume({
        targetRole: targetRole.trim() || workspace.profile.careerGoal,
        resumeText: resumeText.trim(),
      });
      setReview(res.review);
      if (res.warning) {
        setResumeWarning(res.warning);
      }
    } catch (err) {
      setResumeError((err as Error).message || 'Could not analyze resume.');
    } finally {
      setResumeLoading(false);
    }
  };

  const handleGeneratePack = async () => {
    setPackError(null);
    setPackWarning(null);
    setPackLoading(true);
    try {
      const res = await onGenerateQuestions({
        targetRole: targetRole.trim() || workspace.profile.careerGoal,
        focusArea: focusArea.trim(),
      });
      setQuestionPack(res.pack);
      if (res.warning) {
        setPackWarning(res.warning);
      }
      if (res.pack.questions[0]) {
        setSelectedQuestion(res.pack.questions[0].question);
        setSelectedHint(res.pack.questions[0].hint);
        setShowHint(false);
        setFeedback(null);
        setElapsedSeconds(0);
      }
    } catch (err) {
      setPackError((err as Error).message || 'Could not generate interview questions.');
    } finally {
      setPackLoading(false);
    }
  };

  const handleEvaluateSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setEvalError(null);
    setEvalWarning(null);
    if (answerText.trim().length < 20) {
      setEvalError('Write at least 20 characters for your practice answer.');
      return;
    }
    setTimerRunning(false);
    setEvalLoading(true);
    try {
      const res = await onEvaluateAnswer({
        question: selectedQuestion,
        answer: answerText.trim(),
        targetRole: targetRole.trim() || workspace.profile.careerGoal,
      });
      setFeedback(res.feedback);
      if (res.warning) {
        setEvalWarning(res.warning);
      }
    } catch (err) {
      setEvalError((err as Error).message || 'Could not evaluate answer.');
    } finally {
      setEvalLoading(false);
    }
  };

  const wordCount = answerText.trim() ? answerText.trim().split(/\s+/).length : 0;

  return (
    <div className="space-y-6">
      <div className="surface-card-accent rounded-2xl p-6 sm:p-7 flex flex-col xl:flex-row xl:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-violet-300 mb-2">
            <FileText className="h-5 w-5" />
            <span className="text-xs font-semibold">Module 7 · Resume & Interview Prep</span>
          </div>
          <h2 className="font-display text-2xl font-bold text-white">ATS Resume Studio & Interview Simulator</h2>
          <p className="text-sm text-slate-300 mt-1">
            Tailored to <span className="text-white font-medium">{workspace.profile.careerGoal}</span> using{' '}
            {workspace.profile.skills.length} skills, {completedMilestonesCount} roadmap milestones, and{' '}
            {activeProjectsCount} active/completed projects.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1 p-1 rounded-xl bg-slate-900 border border-slate-800 w-fit shrink-0">
          <button
            type="button"
            onClick={() => setActiveTab('builder')}
            className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeTab === 'builder' ? 'bg-violet-600 text-white' : 'text-slate-400 hover:text-white'
            }`}
          >
            ATS Resume Builder
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('analyzer')}
            className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeTab === 'analyzer' ? 'bg-violet-600 text-white' : 'text-slate-400 hover:text-white'
            }`}
          >
            ATS Resume Analyzer
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('interview')}
            className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeTab === 'interview' ? 'bg-violet-600 text-white' : 'text-slate-400 hover:text-white'
            }`}
          >
            Mock Interview Simulator
          </button>
        </div>
      </div>

      {activeTab === 'builder' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <form onSubmit={(e) => void handleBuildResume(e)} className="lg:col-span-5 surface-card rounded-2xl p-6 space-y-4 h-fit">
            <div>
              <h3 className="font-display text-base font-semibold text-white">Build Tailored ATS Resume</h3>
              <p className="text-xs text-slate-400 mt-1">
                Compiles your verified profile skills, completed roadmap milestones, and shipped portfolio projects into a
                clean single-column ATS format.
              </p>
            </div>

            {builderError && (
              <div className="rounded-xl border border-rose-500/40 bg-rose-950/50 px-4 py-3 text-xs text-rose-200">
                {builderError}
              </div>
            )}

            {builderWarning && (
              <div className="rounded-xl border border-amber-500/40 bg-amber-950/40 px-4 py-3 text-xs text-amber-200 flex items-start gap-2">
                <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
                <span>{builderWarning}</span>
              </div>
            )}

            <div>
              <label htmlFor="builder-role" className="block text-xs font-medium text-slate-300 mb-1.5">
                Target Role
              </label>
              <input
                id="builder-role"
                type="text"
                value={targetRole}
                onChange={(e) => setTargetRole(e.target.value)}
                className="w-full rounded-xl border border-slate-700/80 bg-[#0A0F1F] px-3.5 py-2.5 text-sm text-white focus:border-violet-500 focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="builder-note" className="block text-xs font-medium text-slate-300 mb-1.5">
                Recruiter Emphasis Note
              </label>
              <textarea
                id="builder-note"
                rows={4}
                value={highlightNote}
                onChange={(e) => setHighlightNote(e.target.value)}
                className="w-full rounded-xl border border-slate-700/80 bg-[#0A0F1F] px-3.5 py-2.5 text-xs text-slate-100 leading-relaxed focus:border-violet-500 focus:outline-none"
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
              disabled={builderLoading}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-violet-600 px-5 py-3 text-sm font-semibold text-white hover:bg-violet-500 transition-colors disabled:opacity-60 cursor-pointer"
            >
              {builderLoading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Generating ATS Resume...
                </>
              ) : (
                <>
                  <Sparkles className="h-4 w-4" />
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
                      onClick={handleAnalyzeGenerated}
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
      )}

      {activeTab === 'analyzer' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <form onSubmit={(e) => void handleResumeSubmit(e)} className="lg:col-span-6 surface-card rounded-2xl p-6 space-y-4">
            {resumeError && (
              <div className="rounded-xl border border-rose-500/40 bg-rose-950/50 px-4 py-3 text-xs text-rose-200">
                {resumeError}
              </div>
            )}
            {uploadError && (
              <div className="rounded-xl border border-rose-500/40 bg-rose-950/50 px-4 py-3 text-xs text-rose-200">
                {uploadError}
              </div>
            )}
            {resumeWarning && (
              <div className="rounded-xl border border-amber-500/40 bg-amber-950/40 px-4 py-3 text-xs text-amber-200 flex items-start gap-2">
                <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
                <span>{resumeWarning}</span>
              </div>
            )}

            <div>
              <label htmlFor="res-role" className="block text-xs font-medium text-slate-300 mb-1.5">
                Target Role
              </label>
              <input
                id="res-role"
                type="text"
                value={targetRole}
                onChange={(e) => setTargetRole(e.target.value)}
                className="w-full rounded-xl border border-slate-700/80 bg-[#0A0F1F] px-3.5 py-2.5 text-sm text-white focus:border-violet-500 focus:outline-none"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-800 bg-[#0A0F1F] px-3.5 py-2.5">
              <div className="min-w-0">
                <p className="text-xs font-medium text-slate-200">Upload Resume File (.txt, .md, .json)</p>
                <p className="text-[11px] text-slate-400 truncate">
                  {uploadedFileName ? `Loaded: ${uploadedFileName}` : 'Max 1 MB plain-text resume or paste below'}
                </p>
              </div>
              <input
                ref={fileInputRef}
                type="file"
                accept=".txt,.md,.json,.csv,.rtf,text/plain,text/markdown"
                onChange={(e) => void handleFileUpload(e)}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 px-3 py-1.5 text-xs font-semibold text-slate-200 hover:bg-slate-800/70 transition-colors shrink-0 cursor-pointer"
              >
                <Upload className="h-3.5 w-3.5 text-violet-300" />
                Upload File
              </button>
            </div>

            <div>
              <label htmlFor="res-text" className="block text-xs font-medium text-slate-300 mb-1.5">
                Resume Text (Paste or Loaded from File)
              </label>
              <textarea
                id="res-text"
                rows={11}
                value={resumeText}
                onChange={(e) => setResumeText(e.target.value)}
                className="w-full rounded-xl border border-slate-700/80 bg-[#0A0F1F] px-3.5 py-3 text-xs font-mono text-slate-100 leading-relaxed focus:border-violet-500 focus:outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={resumeLoading}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-violet-600 px-5 py-3 text-sm font-semibold text-white hover:bg-violet-500 transition-colors disabled:opacity-60 cursor-pointer"
            >
              {resumeLoading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Auditing Resume...
                </>
              ) : (
                <>
                  <Sparkles className="h-4 w-4" />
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
                  Paste your resume or upload a `.txt` / `.md` file on the left to inspect ATS alignment, missing
                  keywords, and impact-driven bullet rewrites.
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
                          <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400 shrink-0 mt-0.5" />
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
                          <span className="font-mono text-amber-300">→</span>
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
      )}

      {activeTab === 'interview' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-5 surface-card rounded-2xl p-6 space-y-4 h-fit">
            <h3 className="font-display text-base font-semibold text-white">Role-Based Question Generator</h3>
            {packError && (
              <div className="rounded-xl border border-rose-500/40 bg-rose-950/50 px-3 py-2 text-xs text-rose-200">
                {packError}
              </div>
            )}
            {packWarning && (
              <div className="rounded-xl border border-amber-500/40 bg-amber-950/40 px-3 py-2 text-xs text-amber-200 flex items-start gap-2">
                <AlertTriangle className="h-3.5 w-3.5 shrink-0 mt-0.5" />
                <span>{packWarning}</span>
              </div>
            )}
            <div className="space-y-3">
              <div>
                <label htmlFor="int-role" className="block text-xs font-medium text-slate-300 mb-1">
                  Target Role
                </label>
                <input
                  id="int-role"
                  type="text"
                  value={targetRole}
                  onChange={(e) => setTargetRole(e.target.value)}
                  className="w-full rounded-xl border border-slate-700/80 bg-[#0A0F1F] px-3.5 py-2.5 text-sm text-white focus:border-violet-500 focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="int-focus" className="block text-xs font-medium text-slate-300 mb-1">
                  Interview Focus Area
                </label>
                <input
                  id="int-focus"
                  type="text"
                  value={focusArea}
                  onChange={(e) => setFocusArea(e.target.value)}
                  className="w-full rounded-xl border border-slate-700/80 bg-[#0A0F1F] px-3.5 py-2.5 text-sm text-white focus:border-violet-500 focus:outline-none"
                />
              </div>
              <button
                type="button"
                disabled={packLoading}
                onClick={() => void handleGeneratePack()}
                className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-slate-800 hover:bg-slate-700 px-4 py-2.5 text-xs font-semibold text-white transition-colors disabled:opacity-60 cursor-pointer"
              >
                {packLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Mic className="h-4 w-4 text-violet-300" />}
                Generate Question Pack
              </button>
            </div>

            {questionPack && (
              <div className="pt-4 border-t border-slate-800/80 divide-y divide-slate-800/80">
                {questionPack.questions.map((q) => (
                  <button
                    key={q.id}
                    type="button"
                    onClick={() => {
                      setSelectedQuestion(q.question);
                      setSelectedHint(q.hint);
                      setShowHint(false);
                      setFeedback(null);
                      setElapsedSeconds(0);
                      setTimerRunning(false);
                    }}
                    className={`w-full py-3 text-left transition-colors cursor-pointer ${
                      selectedQuestion === q.question ? 'text-violet-200' : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    <p className="text-xs font-mono text-violet-300 mb-1">{q.type}</p>
                    <p className="text-xs leading-relaxed">{q.question}</p>
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="lg:col-span-7 space-y-5">
            <form onSubmit={(e) => void handleEvaluateSubmit(e)} className="surface-card rounded-2xl p-6 space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-semibold text-violet-300 mb-1">Active Interview Prompt</p>
                  <p className="font-display text-base font-semibold text-white leading-snug">{selectedQuestion}</p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <span className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs font-mono text-slate-200 tabular-nums">
                    <Clock className="h-3.5 w-3.5 text-violet-300" />
                    {formatTimer(elapsedSeconds)}
                  </span>
                  <button
                    type="button"
                    onClick={() => setTimerRunning((prev) => !prev)}
                    aria-label={timerRunning ? 'Pause practice timer' : 'Start practice timer'}
                    className="rounded-lg border border-slate-700 p-1.5 text-slate-300 hover:text-white cursor-pointer"
                  >
                    {timerRunning ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setTimerRunning(false);
                      setElapsedSeconds(0);
                    }}
                    aria-label="Reset practice timer"
                    className="rounded-lg border border-slate-700 p-1.5 text-slate-300 hover:text-white cursor-pointer"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              <div>
                <button
                  type="button"
                  onClick={() => setShowHint((prev) => !prev)}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-violet-300 hover:text-white transition-colors cursor-pointer"
                >
                  <HelpCircle className="h-3.5 w-3.5" />
                  {showHint ? 'Hide Coach Hint' : 'Show Coach Hint'}
                </button>
                {showHint && (
                  <p className="mt-2 rounded-xl border border-violet-500/25 bg-violet-950/30 px-3.5 py-2.5 text-xs text-slate-200 leading-relaxed">
                    {selectedHint}
                  </p>
                )}
              </div>

              {evalError && (
                <div className="rounded-xl border border-rose-500/40 bg-rose-950/50 px-3 py-2 text-xs text-rose-200">
                  {evalError}
                </div>
              )}
              {evalWarning && (
                <div className="rounded-xl border border-amber-500/40 bg-amber-950/40 px-3 py-2 text-xs text-amber-200 flex items-start gap-2">
                  <AlertTriangle className="h-3.5 w-3.5 shrink-0 mt-0.5" />
                  <span>{evalWarning}</span>
                </div>
              )}

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label htmlFor="interview-ans" className="text-xs font-medium text-slate-300">
                    Your Answer (use STAR structure or clear technical trade-offs)
                  </label>
                  <span className="text-[11px] font-mono text-slate-400 tabular-nums">{wordCount} words</span>
                </div>
                <textarea
                  id="interview-ans"
                  rows={6}
                  value={answerText}
                  onChange={(e) => setAnswerText(e.target.value)}
                  placeholder="Describe the context, the decision you made, why it mattered, and the measurable result..."
                  className="w-full rounded-xl border border-slate-700/80 bg-[#0A0F1F] px-3.5 py-3 text-sm text-white placeholder:text-slate-500 focus:border-violet-500 focus:outline-none"
                />
              </div>

              <button
                type="submit"
                disabled={evalLoading}
                className="inline-flex items-center gap-2 rounded-xl bg-violet-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-violet-500 transition-colors disabled:opacity-60 cursor-pointer"
              >
                {evalLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
                Evaluate My Answer
              </button>
            </form>

            {feedback && (
              <div className="surface-card rounded-2xl p-6 space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h4 className="font-display text-base font-semibold text-white">Interviewer Feedback</h4>
                    {feedback.score >= 80 && (
                      <p className="text-xs text-emerald-400 mt-0.5">
                        80+ score achieved · Interview Sharp badge unlocked!
                      </p>
                    )}
                  </div>
                  <span className="font-mono text-2xl font-bold text-violet-300 tabular-nums">
                    {feedback.score} / 100
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                  <div>
                    <p className="font-semibold text-emerald-300 mb-1.5">What Worked</p>
                    <ul className="space-y-1 text-slate-300">
                      {feedback.strengths.map((s) => (
                        <li key={s}>· {s}</li>
                      ))}
                    </ul>
                  </div>
                  <div>
                    <p className="font-semibold text-amber-300 mb-1.5">What to Tighten</p>
                    <ul className="space-y-1 text-slate-300">
                      {feedback.gaps.map((g) => (
                        <li key={g}>· {g}</li>
                      ))}
                    </ul>
                  </div>
                </div>

                <div className="pt-3 border-t border-slate-800/80 text-xs space-y-3">
                  <div>
                    <p className="font-semibold text-white mb-1">Model Answer Structure</p>
                    <p className="text-slate-300 leading-relaxed">{feedback.sampleStrongAnswer}</p>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-800/60">
                    <p className="text-violet-300 flex-1 min-w-[200px]">
                      Likely Follow-Up: <span className="text-slate-200">{feedback.followUpQuestion}</span>
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedQuestion(feedback.followUpQuestion);
                        setAnswerText('');
                        setFeedback(null);
                        setElapsedSeconds(0);
                        setTimerRunning(true);
                      }}
                      className="rounded-lg border border-violet-500/40 bg-violet-600/20 px-3 py-1.5 text-xs font-semibold text-violet-200 hover:bg-violet-600/30 transition-colors shrink-0 cursor-pointer"
                    >
                      Practice Follow-Up
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
