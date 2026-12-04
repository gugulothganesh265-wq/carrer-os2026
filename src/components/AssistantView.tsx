import { useEffect, useRef, useState, type FormEvent } from 'react';
import { AlertTriangle, ArrowRight, Bot, Loader2, RotateCcw, Send } from 'lucide-react';
import type { AppRoute, StudentWorkspace } from '../types';

interface AssistantViewProps {
  workspace: StudentWorkspace;
  onSendMessage: (message: string) => Promise<{ warning?: string }>;
  onResetChat: () => Promise<void>;
  onNavigate: (route: AppRoute) => void;
}

const SUGGESTED_PROMPTS = [
  'What should I prioritize this week to raise my readiness score above 80?',
  'Which portfolio project or roadmap milestone unlocks the highest interview value right now?',
  'How can I prepare for Linearity Labs before the application cutoff?',
  'Give me a 5-day plan to close my highest-priority skill gap.',
];

export function AssistantView({ workspace, onSendMessage, onResetChat, onNavigate }: AssistantViewProps) {
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [warning, setWarning] = useState<string | null>(null);
  const scrollEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    scrollEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [workspace.chatHistory.length, loading]);

  const completedMilestones = workspace.roadmap.flatMap((p) => p.milestones).filter((m) => m.completed).length;
  const totalMilestones = workspace.roadmap.flatMap((p) => p.milestones).length;
  const activeOrDoneProjects = workspace.projects.filter(
    (p) => p.status === 'completed' || p.status === 'in_progress'
  ).length;
  const highGaps = workspace.skillGaps.filter((g) => g.priority === 'High').length;

  const send = async (text: string) => {
    const trimmed = text.trim();
    if (trimmed.length < 2 || loading) return;
    setError(null);
    setWarning(null);
    setLoading(true);
    try {
      const res = await onSendMessage(trimmed);
      if (res.warning) {
        setWarning(res.warning);
      }
      setInput('');
    } catch (err) {
      setError((err as Error).message || 'Assistant could not reply.');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    await send(input);
  };

  const handleReset = async () => {
    setError(null);
    setWarning(null);
    setResetting(true);
    try {
      await onResetChat();
    } catch (err) {
      setError((err as Error).message || 'Could not reset conversation.');
    } finally {
      setResetting(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="surface-card-accent rounded-2xl p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-violet-300 mb-1.5">
            <Bot className="h-5 w-5" />
            <span className="text-xs font-semibold">Module 8 · Personal AI Career Mentor</span>
          </div>
          <h2 className="font-display text-2xl font-bold text-white">Contextual Career Guidance & Next Best Actions</h2>
          <p className="text-xs font-mono text-slate-300 mt-1.5 tabular-nums">
            Live Server Context: {workspace.profile.careerGoal} · Readiness {workspace.profile.readinessScore}/100 ·{' '}
            {completedMilestones}/{totalMilestones} milestones · {activeOrDoneProjects} active projects · {highGaps} high
            gaps
          </p>
        </div>

        <button
          type="button"
          disabled={resetting || loading}
          onClick={() => void handleReset()}
          className="self-start lg:self-center inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900/70 px-3.5 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-800/80 transition-colors disabled:opacity-60 shrink-0 cursor-pointer"
        >
          {resetting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RotateCcw className="h-3.5 w-3.5" />}
          New Session
        </button>
      </div>

      {warning && (
        <div role="status" className="rounded-xl border border-amber-400/50 bg-amber-950/40 px-4 py-3 text-xs text-amber-100 flex items-start gap-2">
          <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5 text-amber-300" aria-hidden="true" />
          <span>{warning}</span>
        </div>
      )}

      <div className="surface-card rounded-2xl p-6 flex flex-col min-h-[540px] justify-between">
        <div
          role="log"
          aria-live="polite"
          aria-label="AI Career Mentor conversation"
          className="space-y-5 overflow-y-auto max-h-[460px] pr-1"
        >
          {workspace.chatHistory.map((msg) => (
            <div key={msg.id} className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}>
              <div
                className={`max-w-3xl rounded-2xl px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap ${
                  msg.role === 'user'
                    ? 'bg-violet-600 text-white'
                    : 'bg-slate-900/90 border border-slate-800 text-slate-200'
                }`}
              >
                {msg.content}
              </div>

              {msg.role === 'assistant' && msg.nextBestActions && msg.nextBestActions.length > 0 && (
                <div className="mt-2.5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 max-w-3xl w-full">
                  {msg.nextBestActions.map((action, idx) => (
                    <button
                      key={`${msg.id}-act-${idx}`}
                      type="button"
                      onClick={() => onNavigate(action.targetRoute)}
                      className="rounded-xl border border-violet-500/30 bg-[#0A0F1F] p-3 text-left hover:border-violet-400/60 hover:bg-slate-900/80 transition-colors flex flex-col justify-between gap-2 cursor-pointer"
                    >
                      <div>
                        <p className="text-xs font-semibold text-white leading-snug">{action.title}</p>
                        <p className="text-[11px] text-slate-400 mt-1 leading-relaxed">{action.reason}</p>
                      </div>
                      <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-violet-300">
                        {action.actionLabel}
                        <ArrowRight className="h-3 w-3" />
                      </span>
                    </button>
                  ))}
                </div>
              )}

              <span className="text-[11px] font-mono text-slate-300 mt-1.5 px-1 tabular-nums">
                {msg.role === 'user' ? 'You' : 'Career OS Mentor'} · {msg.timestamp}
              </span>
            </div>
          ))}

          {loading && (
            <div role="status" className="flex items-center gap-2 text-xs text-violet-300 py-2">
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              <span>Reviewing your roadmap, projects, skill gaps & deadlines...</span>
            </div>
          )}
          <div ref={scrollEndRef} />
        </div>

        <div className="pt-5 mt-5 border-t border-slate-800/80 space-y-3">
          {error && (
            <div role="alert" className="rounded-xl border border-rose-400/50 bg-rose-950/50 px-3.5 py-2.5 text-xs text-rose-100">
              {error}
            </div>
          )}

          <div role="group" aria-label="Suggested mentoring prompts" className="flex flex-wrap gap-2">
            {SUGGESTED_PROMPTS.map((prompt) => (
              <button
                key={prompt}
                type="button"
                disabled={loading}
                onClick={() => void send(prompt)}
                className="rounded-xl border border-slate-600 bg-slate-900/70 px-3 py-1.5 text-xs text-slate-200 hover:border-violet-400/60 hover:text-white transition-colors text-left cursor-pointer"
              >
                {prompt}
              </button>
            ))}
          </div>

          <form onSubmit={(e) => void handleSubmit(e)} className="flex gap-2.5">
            <input
              aria-label="Ask your AI Career Mentor"
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask about your roadmap, skill gaps, projects, resume, or deadlines..."
              className="flex-1 rounded-xl border border-slate-600 bg-[#0A0F1F] px-4 py-3 text-sm text-white placeholder:text-slate-400 focus:border-violet-400"
            />
            <button
              type="submit"
              disabled={loading || input.trim().length < 2}
              className="inline-flex items-center gap-2 rounded-xl bg-violet-600 px-5 py-3 text-sm font-semibold text-white hover:bg-violet-500 transition-colors disabled:opacity-60 shrink-0 cursor-pointer"
            >
              <Send className="h-4 w-4" />
              Send
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
