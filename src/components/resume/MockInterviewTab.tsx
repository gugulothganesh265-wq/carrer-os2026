import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { Clock, HelpCircle, Loader2, Mic, Pause, Play, RotateCcw, Sparkles } from 'lucide-react';
import type { InterviewFeedback, InterviewQuestionPack } from '../../types';
import { ErrorBanner, WarningBanner } from '../common/StatusBanner';

interface MockInterviewTabProps {
  targetRole: string;
  onChangeTargetRole: (role: string) => void;
  defaultCareerGoal: string;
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

function formatTimer(totalSec: number): string {
  const mins = Math.floor(totalSec / 60)
    .toString()
    .padStart(2, '0');
  const secs = (totalSec % 60).toString().padStart(2, '0');
  return `${mins}:${secs}`;
}

export function MockInterviewTab({
  targetRole,
  onChangeTargetRole,
  defaultCareerGoal,
  onGenerateQuestions,
  onEvaluateAnswer,
}: MockInterviewTabProps) {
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
  const [timerRunning, setTimerRunning] = useState(false);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);

  useEffect(() => {
    if (!timerRunning) return;
    const id = window.setInterval(() => {
      setElapsedSeconds((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(id);
  }, [timerRunning]);

  const wordCount = useMemo(
    () => (answerText.trim() ? answerText.trim().split(/\s+/).length : 0),
    [answerText]
  );

  const handleGeneratePack = useCallback(async () => {
    setPackError(null);
    setPackWarning(null);
    setPackLoading(true);
    try {
      const res = await onGenerateQuestions({
        targetRole: targetRole.trim() || defaultCareerGoal,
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
  }, [defaultCareerGoal, focusArea, onGenerateQuestions, targetRole]);

  const handleEvaluateSubmit = useCallback(
    async (e: FormEvent) => {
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
          targetRole: targetRole.trim() || defaultCareerGoal,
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
    },
    [answerText, defaultCareerGoal, onEvaluateAnswer, selectedQuestion, targetRole]
  );

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      <div className="lg:col-span-5 surface-card rounded-2xl p-6 space-y-4 h-fit">
        <h3 className="font-display text-base font-semibold text-white">Role-Based Question Generator</h3>
        {packError && <ErrorBanner>{packError}</ErrorBanner>}
        {packWarning && <WarningBanner>{packWarning}</WarningBanner>}

        <div className="space-y-3">
          <div>
            <label htmlFor="int-role" className="block text-xs font-medium text-slate-200 mb-1">
              Target Role
            </label>
            <input
              id="int-role"
              type="text"
              value={targetRole}
              onChange={(e) => onChangeTargetRole(e.target.value)}
              className="w-full rounded-xl border border-slate-600 bg-[#0A0F1F] px-3.5 py-2.5 text-sm text-white focus:border-violet-400"
            />
          </div>
          <div>
            <label htmlFor="int-focus" className="block text-xs font-medium text-slate-200 mb-1">
              Interview Focus Area
            </label>
            <input
              id="int-focus"
              type="text"
              value={focusArea}
              onChange={(e) => setFocusArea(e.target.value)}
              className="w-full rounded-xl border border-slate-600 bg-[#0A0F1F] px-3.5 py-2.5 text-sm text-white focus:border-violet-400"
            />
          </div>
          <button
            type="button"
            disabled={packLoading}
            onClick={() => void handleGeneratePack()}
            className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-slate-800 hover:bg-slate-700 px-4 py-2.5 text-xs font-semibold text-white transition-colors disabled:opacity-60 cursor-pointer"
          >
            {packLoading ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <Mic className="h-4 w-4 text-violet-300" aria-hidden="true" />
            )}
            Generate Question Pack
          </button>
        </div>

        {questionPack && (
          <div className="pt-4 border-t border-slate-800/80 divide-y divide-slate-800/80">
            {questionPack.questions.map((q) => (
              <button
                key={q.id}
                type="button"
                aria-pressed={selectedQuestion === q.question}
                onClick={() => {
                  setSelectedQuestion(q.question);
                  setSelectedHint(q.hint);
                  setShowHint(false);
                  setFeedback(null);
                  setElapsedSeconds(0);
                  setTimerRunning(false);
                }}
                className={`w-full py-3 text-left transition-colors cursor-pointer ${
                  selectedQuestion === q.question ? 'text-violet-200' : 'text-slate-200 hover:text-white'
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
        <form noValidate onSubmit={(e) => void handleEvaluateSubmit(e)} className="surface-card rounded-2xl p-6 space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0 flex-1">
              <p className="text-xs font-semibold text-violet-300 mb-1">Active Interview Prompt</p>
              <p className="font-display text-base font-semibold text-white leading-snug">{selectedQuestion}</p>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <span
                aria-label={`Practice timer ${formatTimer(elapsedSeconds)}`}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-600 bg-slate-900 px-2.5 py-1.5 text-xs font-mono text-slate-100 tabular-nums"
              >
                <Clock className="h-3.5 w-3.5 text-violet-300" aria-hidden="true" />
                {formatTimer(elapsedSeconds)}
              </span>
              <button
                type="button"
                aria-pressed={timerRunning}
                onClick={() => setTimerRunning((prev) => !prev)}
                aria-label={timerRunning ? 'Pause practice timer' : 'Start practice timer'}
                className="rounded-lg border border-slate-600 p-1.5 text-slate-200 hover:text-white cursor-pointer"
              >
                {timerRunning ? <Pause className="h-3.5 w-3.5" aria-hidden="true" /> : <Play className="h-3.5 w-3.5" aria-hidden="true" />}
              </button>
              <button
                type="button"
                onClick={() => {
                  setTimerRunning(false);
                  setElapsedSeconds(0);
                }}
                aria-label="Reset practice timer"
                className="rounded-lg border border-slate-600 p-1.5 text-slate-200 hover:text-white cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>

          <div>
            <button
              type="button"
              aria-expanded={showHint}
              onClick={() => setShowHint((prev) => !prev)}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-violet-300 hover:text-white transition-colors cursor-pointer"
            >
              <HelpCircle className="h-3.5 w-3.5" aria-hidden="true" />
              {showHint ? 'Hide Coach Hint' : 'Show Coach Hint'}
            </button>
            {showHint && (
              <p className="mt-2 rounded-xl border border-violet-400/35 bg-violet-950/35 px-3.5 py-2.5 text-xs text-slate-100 leading-relaxed">
                {selectedHint}
              </p>
            )}
          </div>

          {evalError && <ErrorBanner>{evalError}</ErrorBanner>}
          {evalWarning && <WarningBanner>{evalWarning}</WarningBanner>}

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label htmlFor="interview-ans" className="text-xs font-medium text-slate-200">
                Your Answer (use STAR structure or clear technical trade-offs)
              </label>
              <span className="text-[11px] font-mono text-slate-300 tabular-nums">{wordCount} words</span>
            </div>
            <textarea
              id="interview-ans"
              rows={6}
              maxLength={4000}
              value={answerText}
              onChange={(e) => setAnswerText(e.target.value)}
              placeholder="Describe the context, the decision you made, why it mattered, and the measurable result..."
              className="w-full rounded-xl border border-slate-600 bg-[#0A0F1F] px-3.5 py-3 text-sm text-white placeholder:text-slate-400 focus:border-violet-400"
            />
          </div>

          <button
            type="submit"
            disabled={evalLoading}
            className="inline-flex items-center gap-2 rounded-xl bg-violet-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-violet-500 transition-colors disabled:opacity-60 cursor-pointer"
          >
            {evalLoading ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Sparkles className="h-4 w-4" aria-hidden="true" />}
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
  );
}
