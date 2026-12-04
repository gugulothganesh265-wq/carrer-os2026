import { useCallback, useMemo, useState, type FormEvent } from 'react';
import {
  ArrowRight,
  Award,
  Bell,
  Bookmark,
  Check,
  Clock,
  Loader2,
  Plus,
  Trash2,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { AppRoute, StudentWorkspace } from '../types';

interface DashboardViewProps {
  workspace: StudentWorkspace;
  onNavigate: (route: AppRoute) => void;
  onAddTask: (payload: { title: string; category: string; estimatedMinutes: number; dueLabel: string }) => Promise<void>;
  onToggleTask: (taskId: string) => Promise<void>;
  onDeleteTask: (taskId: string) => Promise<void>;
  onHackathonBookmark: (id: string) => Promise<void>;
  onInternshipBookmark: (id: string) => Promise<void>;
}

export function DashboardView({
  workspace,
  onNavigate,
  onAddTask,
  onToggleTask,
  onDeleteTask,
  onHackathonBookmark,
  onInternshipBookmark,
}: DashboardViewProps) {
  const { profile, tasks, weeklyProgress, skillGaps, hackathons, internships, achievements, activities } = workspace;

  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [newTaskCategory, setNewTaskCategory] = useState('Learning');
  const [newTaskMinutes, setNewTaskMinutes] = useState('30');
  const [taskSubmitting, setTaskSubmitting] = useState(false);
  const [taskError, setTaskError] = useState<string | null>(null);
  const [busyTaskId, setBusyTaskId] = useState<string | null>(null);
  const [avatarFailed, setAvatarFailed] = useState(false);

  const completedTasksCount = useMemo(() => tasks.filter((t) => t.completed).length, [tasks]);
  const totalWeeklyHours = useMemo(
    () => weeklyProgress.reduce((sum, d) => sum + d.hours, 0).toFixed(1),
    [weeklyProgress]
  );
  const totalWeeklyTasks = useMemo(
    () => weeklyProgress.reduce((sum, d) => sum + d.tasksCompleted, 0),
    [weeklyProgress]
  );
  const skillBaselinePct = useMemo(
    () => Math.round(profile.skills.reduce((a, b) => a + b.level, 0) / Math.max(1, profile.skills.length)),
    [profile.skills]
  );

  const topGap = useMemo(() => skillGaps.find((g) => g.priority === 'High') || skillGaps[0], [skillGaps]);
  const urgentInternship = useMemo(
    () => [...internships].sort((a, b) => a.daysLeft - b.daysLeft)[0],
    [internships]
  );
  const earnedBadgesCount = useMemo(() => achievements.filter((a) => a.earned).length, [achievements]);

  const smartNotifications = useMemo(
    () =>
      [
        ...internships.map((i) => ({
          id: `notif-${i.id}`,
          title: `${i.company} · ${i.role}`,
          daysLeft: i.daysLeft,
          deadline: i.deadline,
          kind: 'Internship' as const,
          tracked: i.bookmarked || i.applied,
          statusTag: i.applied ? 'Applied' : i.bookmarked ? 'Bookmarked' : 'Recommended',
          route: 'internships' as AppRoute,
        })),
        ...hackathons.map((h) => ({
          id: `notif-${h.id}`,
          title: h.title,
          daysLeft: h.daysLeft,
          deadline: h.deadline,
          kind: 'Hackathon' as const,
          tracked: h.bookmarked || h.applied,
          statusTag: h.applied ? 'Registered' : h.bookmarked ? 'Bookmarked' : 'Upcoming',
          route: 'hackathons' as AppRoute,
        })),
      ]
        .sort((a, b) => {
          if (a.tracked !== b.tracked) return a.tracked ? -1 : 1;
          return a.daysLeft - b.daysLeft;
        })
        .slice(0, 4),
    [hackathons, internships]
  );

  const handleTaskSubmit = useCallback(
    async (e: FormEvent) => {
      e.preventDefault();
      setTaskError(null);
      if (newTaskTitle.trim().length < 2) {
        setTaskError('Enter a task title of at least 2 characters.');
        return;
      }
      setTaskSubmitting(true);
      try {
        await onAddTask({
          title: newTaskTitle.trim(),
          category: newTaskCategory,
          estimatedMinutes: Number(newTaskMinutes) || 30,
          dueLabel: 'Today',
        });
        setNewTaskTitle('');
      } catch (err) {
        setTaskError((err as Error).message || 'Could not add task.');
      } finally {
        setTaskSubmitting(false);
      }
    },
    [newTaskCategory, newTaskMinutes, newTaskTitle, onAddTask]
  );

  const handleToggle = useCallback(
    async (id: string) => {
      setBusyTaskId(id);
      try {
        await onToggleTask(id);
      } finally {
        setBusyTaskId(null);
      }
    },
    [onToggleTask]
  );

  const handleDelete = useCallback(
    async (id: string) => {
      setBusyTaskId(id);
      try {
        await onDeleteTask(id);
      } finally {
        setBusyTaskId(null);
      }
    },
    [onDeleteTask]
  );

  return (
    <div className="space-y-6">
      {/* Welcome Banner + Readiness Score + Learning Progress */}
      <section className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-stretch">
        <div className="xl:col-span-8 surface-card-accent rounded-2xl p-6 sm:p-7 flex flex-col justify-between">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-5">
            <div className="flex items-center gap-4">
              {!avatarFailed ? (
                <img
                  src={profile.avatarUrl}
                  alt={profile.name}
                  referrerPolicy="no-referrer"
                  onError={() => setAvatarFailed(true)}
                  className="h-14 w-14 rounded-2xl object-cover border border-violet-400/30 shrink-0"
                />
              ) : (
                <div className="h-14 w-14 rounded-2xl bg-violet-600/30 border border-violet-400/30 flex items-center justify-center font-display text-lg font-bold text-white shrink-0">
                  {profile.name.slice(0, 2).toUpperCase()}
                </div>
              )}
              <div>
                <p className="text-xs font-medium text-violet-300">
                  {profile.university} · {profile.major} · Class of {profile.graduationYear}
                </p>
                <h2 className="font-display text-2xl font-bold text-white mt-0.5">
                  Welcome back, {profile.name.split(' ')[0]}
                </h2>
                <p className="text-sm text-slate-300 mt-1">
                  Selected Career Goal: <span className="font-semibold text-white">{profile.careerGoal}</span>
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => onNavigate('profile')}
              className="self-start sm:self-center rounded-xl border border-violet-400/30 bg-slate-900/60 px-4 py-2 text-xs font-semibold text-slate-100 hover:bg-slate-800/80 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Edit Profile & Goal
            </button>
          </div>

          <div className="mt-6 pt-5 border-t border-violet-400/20">
            <div className="flex items-center justify-between text-xs mb-2">
              <span className="font-medium text-slate-200">Learning Roadmap Completion</span>
              <span className="font-mono font-semibold text-violet-300 tabular-nums">
                {profile.learningProgress}% complete
              </span>
            </div>
            <div
              role="progressbar"
              aria-label="Learning Roadmap Completion"
              aria-valuenow={profile.learningProgress}
              aria-valuemin={0}
              aria-valuemax={100}
              className="h-2.5 w-full rounded-full bg-slate-900/90 overflow-hidden"
            >
              <div
                className="h-full rounded-full bg-gradient-to-r from-violet-600 to-indigo-400 transition-all duration-300"
                style={{ width: `${profile.learningProgress}%` }}
              />
            </div>
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-300">
              <span className="tabular-nums">
                {completedTasksCount} of {tasks.length} daily tasks done · {profile.streakDays}-day active streak
              </span>
              <button
                type="button"
                onClick={() => onNavigate('roadmap')}
                className="inline-flex items-center gap-1 font-semibold text-violet-300 hover:text-white transition-colors cursor-pointer"
              >
                Open Learning Roadmap
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </div>

        {/* Career Readiness Score Card */}
        <div className="xl:col-span-4 surface-card rounded-2xl p-6 flex flex-col justify-between">
          <div>
            <p className="text-xs font-medium text-slate-400">Career Readiness Score</p>
            <div className="mt-3 flex items-baseline gap-2">
              <span className="font-display text-5xl font-bold text-white tabular-nums">
                {profile.readinessScore}
              </span>
              <span className="font-mono text-lg text-slate-400 tabular-nums">/ 100</span>
            </div>
            <p className="text-xs text-emerald-400 font-medium mt-2">
              {profile.readinessScore >= 80
                ? 'Interview Ready · Strong match for target internships'
                : profile.readinessScore >= 65
                  ? 'On Track · Closing key architecture gaps next'
                  : 'Building Foundation · Follow your weekly roadmap'}
            </p>
          </div>

          <div className="mt-5 pt-4 border-t border-slate-800/80 space-y-2 text-xs text-slate-300">
            <div className="flex items-center justify-between">
              <span>Skill Baseline</span>
              <span className="font-mono tabular-nums text-white">{skillBaselinePct}%</span>
            </div>
            <div className="flex items-center justify-between">
              <span>Roadmap Progress</span>
              <span className="font-mono tabular-nums text-white">{profile.learningProgress}%</span>
            </div>
            <div className="pt-2">
              <button
                type="button"
                onClick={() => onNavigate('assessment')}
                className="w-full rounded-xl bg-slate-800/80 hover:bg-slate-700/80 px-4 py-2 text-xs font-semibold text-white transition-colors cursor-pointer"
              >
                Re-run Career Assessment
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Next Best Action + Smart Deadline Notifications */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 surface-card rounded-2xl p-6 flex flex-col justify-between">
          <div>
            <p className="text-xs font-semibold text-violet-300 mb-1.5">Next Best Action</p>
            <h3 className="font-display text-xl font-bold text-white mb-2">
              {topGap
                ? `Close your ${topGap.skill} gap (${topGap.currentLevel}% → ${topGap.targetLevel}%)`
                : 'Generate your next roadmap milestone'}
            </h3>
            <p className="text-sm text-slate-300 leading-relaxed">
              {topGap
                ? topGap.actionTip
                : 'Run the AI Skill Gap Analyzer to prioritize what unlocks the highest readiness gain this week.'}
            </p>
            {urgentInternship && (
              <p className="mt-3 text-xs text-slate-400">
                Upcoming priority deadline: <span className="text-slate-200">{urgentInternship.role}</span> at{' '}
                {urgentInternship.company} closes in{' '}
                <span className="font-mono text-amber-300 tabular-nums">{urgentInternship.daysLeft} days</span>.
              </p>
            )}
          </div>
          <div className="mt-5 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => onNavigate('skill-gap')}
              className="inline-flex items-center gap-2 rounded-xl bg-violet-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-violet-500 transition-colors cursor-pointer"
            >
              Open Skill Gap Analyzer
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => onNavigate('resume-interview')}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-700 px-4 py-2.5 text-xs font-semibold text-slate-200 hover:bg-slate-800/70 transition-colors cursor-pointer"
            >
              Prep Resume & Interview
            </button>
          </div>
        </div>

        <div className="lg:col-span-5 surface-card rounded-2xl p-6">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <Bell className="h-4 w-4 text-amber-300" />
              <h3 className="font-display text-base font-semibold text-white">Smart Deadline Notifications</h3>
            </div>
            <span className="text-xs text-slate-400 font-mono tabular-nums">{smartNotifications.length} upcoming</span>
          </div>

          <div className="divide-y divide-slate-800/80">
            {smartNotifications.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate(item.route)}
                className="w-full py-3 first:pt-0 last:pb-0 flex items-center justify-between gap-3 text-left hover:opacity-90 transition-opacity cursor-pointer"
              >
                <div className="min-w-0">
                  <p className="text-sm font-medium text-slate-100 truncate">{item.title}</p>
                  <p className="text-xs text-slate-400 mt-0.5">
                    {item.kind} · <span className={item.tracked ? 'text-violet-300' : 'text-slate-400'}>{item.statusTag}</span> · Cutoff {item.deadline}
                  </p>
                </div>
                <span
                  className={`text-xs font-mono font-semibold whitespace-nowrap shrink-0 tabular-nums ${
                    item.daysLeft <= 15 ? 'text-amber-300' : 'text-slate-300'
                  }`}
                >
                  {item.daysLeft}d left
                </span>
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Daily Learning Tasks + Weekly Progress Report Chart */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Daily Learning Tasks */}
        <div className="lg:col-span-6 surface-card rounded-2xl p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="font-display text-base font-semibold text-white">Daily Learning Tasks</h3>
                <p className="text-xs text-slate-400 mt-0.5 tabular-nums">
                  {completedTasksCount} completed · {tasks.length - completedTasksCount} remaining
                </p>
              </div>
            </div>

            {taskError && (
              <div role="alert" className="mb-3 rounded-xl border border-rose-400/50 bg-rose-950/50 px-3 py-2 text-xs text-rose-100">
                {taskError}
              </div>
            )}

            <form onSubmit={(e) => void handleTaskSubmit(e)} className="mb-4 flex flex-col sm:flex-row gap-2">
              <input
                aria-label="New daily learning task"
                type="text"
                value={newTaskTitle}
                onChange={(e) => setNewTaskTitle(e.target.value)}
                placeholder="Add a focused learning task..."
                className="flex-1 rounded-xl border border-slate-600 bg-[#0A0F1F] px-3.5 py-2 text-sm text-white placeholder:text-slate-400 focus:border-violet-400"
              />
              <div className="flex gap-2">
                <select
                  aria-label="Task Category"
                  value={newTaskCategory}
                  onChange={(e) => setNewTaskCategory(e.target.value)}
                  className="rounded-xl border border-slate-600 bg-[#0A0F1F] px-2.5 py-2 text-xs text-slate-100 focus:border-violet-400"
                >
                  <option value="Learning">Learning</option>
                  <option value="Roadmap">Roadmap</option>
                  <option value="Project">Project</option>
                  <option value="Resume Prep">Resume Prep</option>
                </select>
                <input
                  aria-label="Estimated Minutes"
                  type="number"
                  min={5}
                  max={240}
                  value={newTaskMinutes}
                  onChange={(e) => setNewTaskMinutes(e.target.value)}
                  className="w-16 rounded-xl border border-slate-600 bg-[#0A0F1F] px-2.5 py-2 text-xs text-white font-mono tabular-nums focus:border-violet-400"
                />
                <button
                  type="submit"
                  disabled={taskSubmitting}
                  className="inline-flex items-center gap-1 rounded-xl bg-violet-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-violet-500 transition-colors disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {taskSubmitting ? <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" /> : <Plus className="h-3.5 w-3.5" aria-hidden="true" />}
                  Add
                </button>
              </div>
            </form>

            {tasks.length === 0 ? (
              <div className="py-8 text-center text-sm text-slate-300">
                No tasks scheduled today. Add your first task above to build momentum.
              </div>
            ) : (
              <div className="divide-y divide-slate-800/80">
                {tasks.map((task) => {
                  const busy = busyTaskId === task.id;
                  return (
                    <div key={task.id} className="py-3 flex items-start justify-between gap-3">
                      <button
                        type="button"
                        disabled={busy}
                        aria-pressed={task.completed}
                        aria-label={`Toggle completion for ${task.title}`}
                        onClick={() => void handleToggle(task.id)}
                        className="flex items-start gap-3 text-left flex-1 min-w-0 cursor-pointer"
                      >
                        <span
                          aria-hidden="true"
                          className={`mt-0.5 h-5 w-5 rounded-md border flex items-center justify-center shrink-0 transition-colors ${
                            task.completed
                              ? 'bg-emerald-500/20 border-emerald-400 text-emerald-300'
                              : 'border-slate-500 bg-slate-900 text-transparent hover:border-violet-400'
                          }`}
                        >
                          <Check className="h-3.5 w-3.5" />
                        </span>
                        <div className="min-w-0">
                          <p
                            className={`text-sm font-medium ${
                              task.completed ? 'line-through text-slate-300' : 'text-slate-100'
                            }`}
                          >
                            {task.title}
                          </p>
                          <p className="text-xs text-slate-300 mt-0.5 flex items-center gap-2 font-mono tabular-nums">
                            <span>{task.category}</span>
                            <span aria-hidden="true">·</span>
                            <span className="inline-flex items-center gap-1">
                              <Clock className="h-3 w-3" aria-hidden="true" />
                              {task.estimatedMinutes}m
                            </span>
                            <span aria-hidden="true">·</span>
                            <span>{task.dueLabel}</span>
                          </p>
                        </div>
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void handleDelete(task.id)}
                        aria-label={`Delete task ${task.title}`}
                        className="p-1.5 text-slate-300 hover:text-rose-300 transition-colors cursor-pointer"
                      >
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Weekly Progress Report Summary (Recharts) */}
        <div className="lg:col-span-6 surface-card rounded-2xl p-6 flex flex-col justify-between">
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2 mb-5">
              <div>
                <h3 className="font-display text-base font-semibold text-white">Weekly Progress Report</h3>
                <p className="text-xs text-slate-400 mt-0.5">Focused study hours & task throughput</p>
              </div>
              <div className="flex items-center gap-5 text-xs font-mono tabular-nums">
                <div>
                  <span className="text-slate-400">Hours </span>
                  <span className="font-semibold text-white">{totalWeeklyHours}h</span>
                </div>
                <div>
                  <span className="text-slate-400">Tasks </span>
                  <span className="font-semibold text-violet-300">{totalWeeklyTasks}</span>
                </div>
              </div>
            </div>

            <div role="region" aria-label="Weekly Progress Report chart" className="h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={weeklyProgress} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
                  <defs>
                    <linearGradient id="weeklyHoursGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#8B5CF6" stopOpacity={0.45} />
                      <stop offset="95%" stopColor="#8B5CF6" stopOpacity={0.0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.16)" vertical={false} />
                  <XAxis dataKey="day" stroke="#94A3B8" fontSize={12} tickLine={false} axisLine={false} />
                  <YAxis stroke="#94A3B8" fontSize={12} tickLine={false} axisLine={false} unit="h" />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#0F172A',
                      border: '1px solid rgba(139,92,246,0.35)',
                      borderRadius: '12px',
                      fontSize: '12px',
                      color: '#F8FAFC',
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="hours"
                    name="Study Hours"
                    stroke="#8B5CF6"
                    strokeWidth={2.5}
                    fillOpacity={1}
                    fill="url(#weeklyHoursGrad)"
                  />
                </AreaChart>
              </ResponsiveContainer>
              <table className="sr-only">
                <caption>Weekly study hours and tasks completed</caption>
                <thead>
                  <tr>
                    <th scope="col">Day</th>
                    <th scope="col">Study Hours</th>
                    <th scope="col">Tasks Completed</th>
                  </tr>
                </thead>
                <tbody>
                  {weeklyProgress.map((d) => (
                    <tr key={d.day}>
                      <td>{d.day}</td>
                      <td>{d.hours}h</td>
                      <td>{d.tasksCompleted}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="mt-4 pt-4 border-t border-slate-800/80 flex items-center justify-between text-xs text-slate-300">
            <span>Weekly Velocity: +8 readiness points over last 7 days</span>
            <span className="font-mono text-emerald-400 tabular-nums">Consistent</span>
          </div>
        </div>
      </section>

      {/* Upcoming Hackathons + Recommended Internships */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="surface-card rounded-2xl p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-display text-base font-semibold text-white">Upcoming Hackathons</h3>
            <button
              type="button"
              onClick={() => onNavigate('hackathons')}
              className="text-xs font-semibold text-violet-300 hover:text-white cursor-pointer"
            >
              View All
            </button>
          </div>

          <div className="divide-y divide-slate-800/80">
            {hackathons.slice(0, 3).map((hack) => (
              <div key={hack.id} className="py-3.5 first:pt-0 last:pb-0 flex items-start justify-between gap-4">
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-white truncate">{hack.title}</p>
                  <p className="text-xs text-slate-400 mt-0.5">
                    {hack.mode} · {hack.dateLabel} · {hack.prizePool}
                  </p>
                  <p className="text-xs text-violet-300 font-mono tabular-nums mt-1">
                    {hack.matchScore}% profile match · Deadline {hack.deadline}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => void onHackathonBookmark(hack.id)}
                  aria-label={`Bookmark ${hack.title}`}
                  className={`p-2 rounded-lg border transition-colors shrink-0 cursor-pointer ${
                    hack.bookmarked
                      ? 'border-violet-500/40 bg-violet-600/20 text-violet-200'
                      : 'border-slate-700 text-slate-400 hover:text-white'
                  }`}
                >
                  <Bookmark className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>
        </div>

        <div className="surface-card rounded-2xl p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-display text-base font-semibold text-white">Recommended Internships</h3>
            <button
              type="button"
              onClick={() => onNavigate('internships')}
              className="text-xs font-semibold text-violet-300 hover:text-white cursor-pointer"
            >
              View All
            </button>
          </div>

          <div className="divide-y divide-slate-800/80">
            {internships.slice(0, 3).map((item) => (
              <div key={item.id} className="py-3.5 first:pt-0 last:pb-0 flex items-start justify-between gap-4">
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-white truncate">{item.role}</p>
                  <p className="text-xs text-slate-400 mt-0.5">
                    {item.company} · {item.location} · {item.stipend}
                  </p>
                  <p className="text-xs text-emerald-400 font-mono tabular-nums mt-1">
                    {item.matchScore}% skill fit · Apply by {item.deadline}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => void onInternshipBookmark(item.id)}
                  aria-label={`Bookmark ${item.role}`}
                  className={`p-2 rounded-lg border transition-colors shrink-0 cursor-pointer ${
                    item.bookmarked
                      ? 'border-violet-500/40 bg-violet-600/20 text-violet-200'
                      : 'border-slate-700 text-slate-400 hover:text-white'
                  }`}
                >
                  <Bookmark className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Achievement Badges + Recent Activities */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-6 surface-card rounded-2xl p-6">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <Award className="h-4 w-4 text-violet-300" />
              <h3 className="font-display text-base font-semibold text-white">Achievement Badges</h3>
            </div>
            <span className="text-xs font-mono text-slate-400 tabular-nums">
              {earnedBadgesCount} / {achievements.length} unlocked
            </span>
          </div>

          <div className="divide-y divide-slate-800/80">
            {achievements.map((badge) => (
              <div key={badge.id} className="py-3 first:pt-0 last:pb-0 flex items-start justify-between gap-3">
                <div>
                  <p className={`text-sm font-semibold ${badge.earned ? 'text-white' : 'text-slate-400'}`}>
                    {badge.title}
                  </p>
                  <p className="text-xs text-slate-400 mt-0.5">{badge.description}</p>
                </div>
                <span
                  className={`text-xs font-mono shrink-0 tabular-nums ${
                    badge.earned ? 'text-emerald-300' : 'text-slate-300'
                  }`}
                >
                  {badge.earned ? `Earned · ${badge.earnedDate || 'Yes'}` : 'Locked'}
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="lg:col-span-6 surface-card rounded-2xl p-6">
          <h3 className="font-display text-base font-semibold text-white mb-4">Recent Activities</h3>
          <div className="divide-y divide-slate-800/80">
            {activities.slice(0, 5).map((act) => (
              <div key={act.id} className="py-3 first:pt-0 last:pb-0 flex items-start justify-between gap-4">
                <div className="min-w-0">
                  <p className="text-sm font-medium text-slate-100">{act.title}</p>
                  <p className="text-xs text-slate-300 mt-0.5 truncate">{act.detail}</p>
                </div>
                <span className="text-xs text-slate-300 font-mono whitespace-nowrap shrink-0 tabular-nums">
                  {act.timestamp}
                </span>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
