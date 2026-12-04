import { useState, type FormEvent } from 'react';
import { ArrowLeft, ArrowRight, Loader2, Sparkles } from 'lucide-react';

interface AuthViewProps {
  initialMode: 'login' | 'register';
  onBackToLanding: () => void;
  onLogin: (email: string, password: string) => Promise<void>;
  onRegister: (payload: {
    name: string;
    email: string;
    password: string;
    university: string;
    major: string;
    graduationYear: string;
    careerGoal: string;
  }) => Promise<void>;
  onTryDemo: () => Promise<void>;
}

const CAREER_GOALS = [
  'Full-Stack AI Engineer',
  'Software Engineering Intern',
  'Machine Learning Engineer',
  'Product Manager (Technical)',
  'Cloud & DevOps Engineer',
  'Data Scientist',
];

export function AuthView({
  initialMode,
  onBackToLanding,
  onLogin,
  onRegister,
  onTryDemo,
}: AuthViewProps) {
  const [mode, setMode] = useState<'login' | 'register'>(initialMode);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [university, setUniversity] = useState('');
  const [major, setMajor] = useState('');
  const [graduationYear, setGraduationYear] = useState('2027');
  const [careerGoal, setCareerGoal] = useState(CAREER_GOALS[0]);

  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [demoLoading, setDemoLoading] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    if (mode === 'register' && name.trim().length < 2) {
      setError('Please enter your full name (at least 2 characters).');
      return;
    }
    const trimmedEmail = email.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setError('Please enter a valid email address.');
      return;
    }
    if (password.length < 8) {
      setError('Password must be at least 8 characters long.');
      return;
    }

    setLoading(true);
    try {
      if (mode === 'login') {
        await onLogin(trimmedEmail, password);
      } else {
        await onRegister({
          name: name.trim(),
          email: trimmedEmail,
          password,
          university: university.trim() || 'State University',
          major: major.trim() || 'Computer Science',
          graduationYear: graduationYear.trim() || '2027',
          careerGoal,
        });
      }
    } catch (err) {
      setError((err as Error).message || 'Authentication failed. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleDemoClick = async () => {
    setError(null);
    setDemoLoading(true);
    try {
      await onTryDemo();
    } catch (err) {
      setError((err as Error).message || 'Could not start demo account.');
    } finally {
      setDemoLoading(false);
    }
  };

  return (
    <div className="min-h-screen navy-purple-canvas flex flex-col justify-between px-6 py-8">
      <a href="#main-content" className="skip-link">
        Skip to main content
      </a>

      <header className="mx-auto w-full max-w-5xl flex items-center justify-between">
        <button
          type="button"
          onClick={onBackToLanding}
          className="inline-flex items-center gap-2 text-sm font-medium text-slate-200 hover:text-white transition-colors cursor-pointer"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to Overview
        </button>
        <span className="font-display text-base font-bold tracking-tight text-white">CAREER OS</span>
      </header>

      <main
        id="main-content"
        tabIndex={-1}
        className="mx-auto w-full max-w-5xl my-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch"
      >
        {/* Left Context Panel */}
        <section
          aria-label="Workspace Demo Overview"
          className="lg:col-span-5 surface-card-accent rounded-2xl p-8 flex flex-col justify-between"
        >
          <div>
            <p className="text-xs font-medium text-violet-300 mb-3">Student Career Workspace</p>
            <h1 className="font-display text-3xl font-bold text-white leading-tight mb-4">
              From Career Confusion to Career Clarity.
            </h1>
            <p className="text-sm text-slate-200 leading-relaxed mb-6">
              Sign in or create your student workspace to save your assessments, track daily learning tasks, monitor
              skill gaps, and organize hackathon and internship deadlines.
            </p>
          </div>

          <div className="pt-6 border-t border-violet-400/20">
            <p className="text-xs font-medium text-slate-200 mb-3">
              Want to explore immediately without filling forms?
            </p>
            <button
              type="button"
              disabled={demoLoading || loading}
              onClick={() => void handleDemoClick()}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-white text-slate-950 px-5 py-3 text-sm font-semibold hover:bg-slate-100 transition-colors disabled:opacity-60 cursor-pointer"
            >
              {demoLoading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  Loading Demo Workspace...
                </>
              ) : (
                <>
                  <Sparkles className="h-4 w-4 text-violet-700" aria-hidden="true" />
                  Continue with Demo Student
                </>
              )}
            </button>
            <p className="mt-2.5 text-xs text-slate-300">
              Loads Ananya Sharma (B.S. CS · Full-Stack AI Engineer · 74/100 Readiness).
            </p>
          </div>
        </section>

        {/* Right Form Panel */}
        <section aria-label="Student Authentication" className="lg:col-span-7 surface-card rounded-2xl p-8">
          <div
            role="tablist"
            aria-label="Authentication mode"
            className="flex items-center gap-1 p-1 rounded-xl bg-slate-900/90 border border-slate-700 mb-6 w-fit"
          >
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'login'}
              onClick={() => {
                setMode('login');
                setError(null);
              }}
              className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                mode === 'login' ? 'bg-violet-600 text-white' : 'text-slate-300 hover:text-white'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'register'}
              onClick={() => {
                setMode('register');
                setError(null);
              }}
              className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                mode === 'register' ? 'bg-violet-600 text-white' : 'text-slate-300 hover:text-white'
              }`}
            >
              Create Account
            </button>
          </div>

          <h2 className="font-display text-2xl font-bold text-white mb-1">
            {mode === 'login' ? 'Welcome back' : 'Create your Career OS profile'}
          </h2>
          <p className="text-sm text-slate-300 mb-6">
            {mode === 'login'
              ? 'Enter your credentials to resume your career roadmap.'
              : 'Takes under a minute—your dashboard and roadmap initialize automatically.'}
          </p>

          {error && (
            <div
              id="auth-error"
              role="alert"
              className="mb-5 rounded-xl border border-rose-400/50 bg-rose-950/60 px-4 py-3 text-sm text-rose-100"
            >
              {error}
            </div>
          )}

          <form noValidate onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
            {mode === 'register' && (
              <div>
                <label htmlFor="auth-name" className="block text-xs font-medium text-slate-200 mb-1.5">
                  Full Name
                </label>
                <input
                  id="auth-name"
                  type="text"
                  required
                  aria-invalid={Boolean(error && name.trim().length < 2)}
                  aria-describedby={error ? 'auth-error' : undefined}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Alex Rivera"
                  className="w-full rounded-xl border border-slate-600 bg-[#0A0F1F] px-4 py-2.5 text-sm text-white placeholder:text-slate-400 focus:border-violet-400"
                />
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="auth-email" className="block text-xs font-medium text-slate-200 mb-1.5">
                  Student Email
                </label>
                <input
                  id="auth-email"
                  type="email"
                  required
                  aria-invalid={Boolean(error)}
                  aria-describedby={error ? 'auth-error' : undefined}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@university.edu"
                  className="w-full rounded-xl border border-slate-600 bg-[#0A0F1F] px-4 py-2.5 text-sm text-white placeholder:text-slate-400 focus:border-violet-400"
                />
              </div>

              <div>
                <label htmlFor="auth-password" className="block text-xs font-medium text-slate-200 mb-1.5">
                  Password (min. 8 characters)
                </label>
                <input
                  id="auth-password"
                  type="password"
                  required
                  minLength={8}
                  aria-invalid={Boolean(error && password.length < 8)}
                  aria-describedby={error ? 'auth-error' : undefined}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full rounded-xl border border-slate-600 bg-[#0A0F1F] px-4 py-2.5 text-sm text-white placeholder:text-slate-400 focus:border-violet-400"
                />
              </div>
            </div>

            {mode === 'register' && (
              <>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="auth-university" className="block text-xs font-medium text-slate-200 mb-1.5">
                      University / College
                    </label>
                    <input
                      id="auth-university"
                      type="text"
                      value={university}
                      onChange={(e) => setUniversity(e.target.value)}
                      placeholder="Pacific Tech University"
                      className="w-full rounded-xl border border-slate-600 bg-[#0A0F1F] px-4 py-2.5 text-sm text-white placeholder:text-slate-400 focus:border-violet-400"
                    />
                  </div>
                  <div>
                    <label htmlFor="auth-major" className="block text-xs font-medium text-slate-200 mb-1.5">
                      Major & Grad Year
                    </label>
                    <div className="grid grid-cols-3 gap-2">
                      <input
                        id="auth-major"
                        type="text"
                        value={major}
                        onChange={(e) => setMajor(e.target.value)}
                        placeholder="B.S. CS"
                        className="col-span-2 rounded-xl border border-slate-600 bg-[#0A0F1F] px-3 py-2.5 text-sm text-white placeholder:text-slate-400 focus:border-violet-400"
                      />
                      <input
                        aria-label="Graduation Year"
                        type="text"
                        value={graduationYear}
                        onChange={(e) => setGraduationYear(e.target.value)}
                        placeholder="2027"
                        className="rounded-xl border border-slate-600 bg-[#0A0F1F] px-3 py-2.5 text-sm text-white placeholder:text-slate-400 focus:border-violet-400 tabular-nums"
                      />
                    </div>
                  </div>
                </div>

                <div>
                  <label htmlFor="auth-goal" className="block text-xs font-medium text-slate-200 mb-1.5">
                    Primary Career Goal
                  </label>
                  <select
                    id="auth-goal"
                    value={careerGoal}
                    onChange={(e) => setCareerGoal(e.target.value)}
                    className="w-full rounded-xl border border-slate-600 bg-[#0A0F1F] px-4 py-2.5 text-sm text-white focus:border-violet-400"
                  >
                    {CAREER_GOALS.map((g) => (
                      <option key={g} value={g}>
                        {g}
                      </option>
                    ))}
                  </select>
                </div>
              </>
            )}

            <button
              type="submit"
              disabled={loading || demoLoading}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-violet-600 px-5 py-3 text-sm font-semibold text-white hover:bg-violet-500 transition-colors disabled:opacity-60 cursor-pointer"
            >
              {loading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  {mode === 'login' ? 'Signing In...' : 'Creating Workspace...'}
                </>
              ) : (
                <>
                  {mode === 'login' ? 'Sign In to Career OS' : 'Create Account & Continue'}
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </>
              )}
            </button>
          </form>
        </section>
      </main>

      <footer className="mx-auto w-full max-w-5xl text-center text-xs text-slate-300">
        Your profile, tasks, and roadmaps are persisted on the Career OS backend.
      </footer>
    </div>
  );
}
