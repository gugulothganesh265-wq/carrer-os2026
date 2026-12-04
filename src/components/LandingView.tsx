import { useState } from 'react';
import { ArrowRight, CheckCircle2, Compass, Layers, Target } from 'lucide-react';

interface LandingViewProps {
  isAuthenticated: boolean;
  onStartAuth: (mode: 'login' | 'register') => void;
  onTryDemo: () => Promise<void>;
  onOpenWorkspace: () => void;
  demoLoading: boolean;
}

const JOURNEY_STEPS = [
  {
    step: '01',
    title: 'Account & Baseline Setup',
    detail: 'Create your student profile with degree, graduation year, and current technical background.',
  },
  {
    step: '02',
    title: 'AI Career Assessment',
    detail: 'Map your interests, strengths, and work style to high-fit engineering and product roles.',
  },
  {
    step: '03',
    title: 'Target Role Selection',
    detail: 'Lock in a concrete career goal and compute your baseline Career Readiness Score.',
  },
  {
    step: '04',
    title: 'Personalized Learning Roadmap',
    detail: 'Generate phased weekly milestones calibrated to your semester schedule and hours.',
  },
  {
    step: '05',
    title: 'Skill Gap Diagnostics',
    detail: 'Compare your current competencies against real hiring bars to isolate priority gaps.',
  },
  {
    step: '06',
    title: 'Daily Task Execution',
    detail: 'Break big milestones into focused 20–45 minute daily study and build actions.',
  },
  {
    step: '07',
    title: 'Portfolio Project Building',
    detail: 'Ship AI-recommended full-stack projects with measurable resume impact bullets.',
  },
  {
    step: '08',
    title: 'Hackathon & Internship Matching',
    detail: 'Track ranked hackathons and internships with smart deadline notifications.',
  },
  {
    step: '09',
    title: 'Resume & Interview Readiness',
    detail: 'Refine ATS bullet points and practice timed technical and behavioral answers.',
  },
  {
    step: '10',
    title: 'Continuous Progress Tracking',
    detail: 'Monitor weekly study velocity, earn badges, and watch your readiness score climb.',
  },
];

export function LandingView({
  isAuthenticated,
  onStartAuth,
  onTryDemo,
  onOpenWorkspace,
  demoLoading,
}: LandingViewProps) {
  const [heroImgFailed, setHeroImgFailed] = useState(false);

  return (
    <div id="top" className="min-h-screen navy-purple-canvas text-slate-100">
      <a href="#main-content" className="skip-link">
        Skip to main content
      </a>

      {/* 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-30 border-b border-slate-800/80 bg-[#080C18]/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-8 px-6 py-4">
          <a
            href="#top"
            className="font-display text-lg font-bold tracking-tight text-white whitespace-nowrap shrink-0"
          >
            CAREER OS
          </a>

          <nav aria-label="Primary navigation" className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-200">
            <a href="#journey" className="hover:text-white transition-colors whitespace-nowrap shrink-0">
              10-Step Journey
            </a>
            <a href="#capabilities" className="hover:text-white transition-colors whitespace-nowrap shrink-0">
              Capabilities
            </a>
            <a href="#outcomes" className="hover:text-white transition-colors whitespace-nowrap shrink-0">
              Readiness
            </a>
            <button
              type="button"
              onClick={() => onStartAuth('login')}
              className="hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Sign In
            </button>
          </nav>

          <div className="flex items-center shrink-0">
            {isAuthenticated ? (
              <button
                type="button"
                onClick={onOpenWorkspace}
                className="inline-flex items-center gap-2 rounded-lg bg-violet-600 px-4 py-2 text-sm font-semibold text-white hover:bg-violet-500 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Open Workspace
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => onStartAuth('register')}
                className="inline-flex items-center gap-2 rounded-lg bg-violet-600 px-4 py-2 text-sm font-semibold text-white hover:bg-violet-500 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Get Started
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
            )}
          </div>
        </div>
      </header>

      <main id="main-content" tabIndex={-1}>
        {/* Hero Split */}
        <section className="mx-auto max-w-7xl px-6 pt-14 pb-16 lg:pt-20 lg:pb-24">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
            <div className="lg:col-span-6 flex flex-col justify-center">
              <p className="text-sm font-medium text-violet-300 mb-3">
                CAREER OS · AI-Powered Career Companion
              </p>
              <h1
                className="font-display font-bold tracking-tight text-white leading-[1.08] mb-5"
                style={{ fontSize: 'clamp(2.25rem, 4vw, 3.65rem)', textWrap: 'balance' }}
              >
                From Career Confusion to Career Clarity.
              </h1>
              <p className="text-base sm:text-lg text-slate-300 leading-relaxed max-w-xl mb-8">
                Turn scattered courses and unread job boards into a structured operating system. Assess your strengths,
                close critical skill gaps, build recruiter-ready projects, and track every hackathon and internship
                deadline in one workspace.
              </p>

              <div className="flex flex-wrap items-center gap-4">
                <button
                  type="button"
                  onClick={() => (isAuthenticated ? onOpenWorkspace() : onStartAuth('register'))}
                  className="inline-flex items-center gap-2 rounded-xl bg-violet-600 px-6 py-3.5 text-sm font-semibold text-white hover:bg-violet-500 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {isAuthenticated ? 'Return to Dashboard' : 'Create Student Account'}
                  <ArrowRight className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  disabled={demoLoading}
                  onClick={() => void onTryDemo()}
                  className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-900/70 px-5 py-3.5 text-sm font-semibold text-slate-100 hover:border-violet-400/60 hover:bg-slate-800/80 transition-colors disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {demoLoading ? 'Launching Demo...' : 'Launch Demo Student'}
                </button>
              </div>

              <div className="mt-8 pt-6 border-t border-slate-800/80 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-slate-400">
                <span>10-Step Guided Career Workflow</span>
                <span aria-hidden="true">·</span>
                <span>Server-Side Gemini Career Intelligence</span>
                <span aria-hidden="true">·</span>
                <span>Instant Demo Workspace</span>
              </div>
            </div>

            <div className="lg:col-span-6">
              <div className="relative h-full min-h-[300px] lg:min-h-[420px] rounded-2xl overflow-hidden border border-violet-500/20 bg-[#10162B]">
                {!heroImgFailed ? (
                  <img
                    src="/src/assets/images/hero_career_workspace_1796305131851.jpg"
                    alt="University engineering student planning a technical career roadmap at night"
                    referrerPolicy="no-referrer"
                    onError={() => setHeroImgFailed(true)}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="h-full w-full flex flex-col items-center justify-center p-8 bg-gradient-to-br from-[#131936] via-[#1B163B] to-[#0D1326]">
                    <Compass className="h-12 w-12 text-violet-400 mb-3" />
                    <p className="font-display text-lg font-semibold text-white">CAREER OS Workspace</p>
                  </div>
                )}
                <div className="absolute inset-0 bg-gradient-to-t from-[#080C18]/90 via-[#080C18]/25 to-transparent" />
                <div className="absolute bottom-5 left-5 right-5 flex flex-wrap items-end justify-between gap-4">
                  <div>
                    <p className="text-xs text-violet-300 font-medium">Sample Readiness Snapshot</p>
                    <p className="font-display text-lg font-semibold text-white">
                      Full-Stack AI Engineer Track
                    </p>
                  </div>
                  <div className="text-right font-mono tabular-nums">
                    <span className="text-2xl font-bold text-white">74</span>
                    <span className="text-sm text-slate-300"> / 100 Readiness</span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* 4-column metric strip below hero split */}
          <div id="outcomes" className="mt-12 grid grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              { label: 'Guided Student Journey', value: '10 Steps', note: 'Assessment to tracking' },
              { label: 'Core Career Modules', value: '9 Tools', note: 'Unified in one sidebar' },
              { label: 'Readiness Scoring', value: '0–100', note: 'Live milestone updates' },
              { label: 'Opportunity Radar', value: 'Real-Time', note: 'Hackathons & internships' },
            ].map((item) => (
              <div key={item.label} className="surface-card rounded-2xl p-5">
                <p className="text-xs text-slate-400 mb-1.5">{item.label}</p>
                <p className="font-display text-2xl font-bold text-white tabular-nums">{item.value}</p>
                <p className="text-xs text-slate-400 mt-1">{item.note}</p>
              </div>
            ))}
          </div>
        </section>

        {/* 10-Step Student Journey Overview */}
        <section id="journey" className="border-t border-slate-800/80 bg-[#0B1020]/70 py-16 lg:py-20">
          <div className="mx-auto max-w-7xl px-6">
            <div className="max-w-2xl mb-12">
              <p className="text-sm font-medium text-violet-300 mb-2">Structured Progression</p>
              <h2
                className="font-display text-3xl font-bold tracking-tight text-white mb-3"
                style={{ textWrap: 'balance' }}
              >
                The 10-Step Student Career Journey
              </h2>
              <p className="text-slate-300 text-base">
                Every stage connects directly to your workspace data—from initial onboarding to daily interview prep
                and verified progress tracking.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4">
              {JOURNEY_STEPS.map((item) => (
                <div
                  key={item.step}
                  className="surface-card rounded-2xl p-5 flex flex-col justify-between transition-transform duration-200 hover:-translate-y-0.5"
                >
                  <div>
                    <p className="font-mono text-xs font-semibold text-violet-300 tabular-nums mb-2">
                      Step {item.step}
                    </p>
                    <h3 className="font-display text-base font-semibold text-white mb-2 leading-snug">
                      {item.title}
                    </h3>
                    <p className="text-xs text-slate-300 leading-relaxed">{item.detail}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Capabilities Bento Grid */}
        <section id="capabilities" className="py-16 lg:py-20">
          <div className="mx-auto max-w-7xl px-6">
            <div className="max-w-2xl mb-10">
              <p className="text-sm font-medium text-violet-300 mb-2">Integrated Workspace</p>
              <h2
                className="font-display text-3xl font-bold tracking-tight text-white mb-3"
                style={{ textWrap: 'balance' }}
              >
                Built for Execution, Not Guesswork
              </h2>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
              <div className="lg:col-span-2 surface-card-accent rounded-2xl p-7 flex flex-col justify-between">
                <div>
                  <div className="flex items-center gap-2.5 text-violet-300 mb-3">
                    <Target className="h-5 w-5" />
                    <span className="text-sm font-semibold">01. Diagnostic Clarity & Roadmapping</span>
                  </div>
                  <h3 className="font-display text-2xl font-bold text-white mb-3">
                    AI Career Assessment, Skill Gap Analyzer & Weekly Roadmap
                  </h3>
                  <p className="text-sm text-slate-300 leading-relaxed max-w-2xl">
                    Evaluate where your skills stand against real internship hiring bars, generate a custom 3-phase
                    learning plan, and check off milestones to raise your Career Readiness Score automatically.
                  </p>
                </div>
                <div className="mt-6 pt-5 border-t border-violet-400/20 grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs text-slate-300">
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
                    <span>Role Fit Scoring</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
                    <span>Gap Priority Matrix</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
                    <span>Interactive Milestones</span>
                  </div>
                </div>
              </div>

              <div className="surface-card rounded-2xl p-7 flex flex-col justify-between">
                <div>
                  <div className="flex items-center gap-2.5 text-violet-300 mb-3">
                    <Layers className="h-5 w-5" />
                    <span className="text-sm font-semibold">02. Proof & Placement</span>
                  </div>
                  <h3 className="font-display text-xl font-bold text-white mb-3">
                    Projects, Hackathons, Internships & Mock Interviews
                  </h3>
                  <p className="text-sm text-slate-300 leading-relaxed">
                    Generate portfolio project specs with resume bullets, bookmark upcoming hackathons and internships
                    with deadline alerts, and rehearse answers with your Career Assistant.
                  </p>
                </div>
                <div className="mt-6">
                  <button
                    type="button"
                    onClick={() => (isAuthenticated ? onOpenWorkspace() : onStartAuth('register'))}
                    className="inline-flex items-center gap-2 text-sm font-semibold text-violet-300 hover:text-violet-200 transition-colors cursor-pointer"
                  >
                    Start building your plan
                    <ArrowRight className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-slate-800/80 py-8">
        <div className="mx-auto max-w-7xl px-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-400">
          <p>CAREER OS — From Career Confusion to Career Clarity.</p>
          <div className="flex items-center gap-6">
            <button type="button" onClick={() => onStartAuth('login')} className="hover:text-white cursor-pointer">
              Sign In
            </button>
            <button type="button" onClick={() => onStartAuth('register')} className="hover:text-white cursor-pointer">
              Register
            </button>
            <button type="button" onClick={() => void onTryDemo()} className="hover:text-white cursor-pointer">
              Demo Student
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
