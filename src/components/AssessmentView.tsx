import { useCallback, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Compass,
  Loader2,
  Map,
  Plus,
  Sparkles,
} from 'lucide-react';
import type { AppRoute, AssessmentResult, StudentWorkspace } from '../types';
import { AssessmentResultsPanel } from './assessment/AssessmentResultsPanel';
import { ErrorBanner } from './common/StatusBanner';

interface AssessmentViewProps {
  workspace: StudentWorkspace;
  onRunAssessment: (payload: {
    interests: string[];
    strengths: string[];
    weaknesses: string[];
    educationLevel: string;
    branch: string;
    careerGoals: string;
    preferredWorkStyle: string;
    currentSkills: string[];
  }) => Promise<{ result: AssessmentResult; warning?: string }>;
  onSelectCareerGoal: (careerGoal: string, generateRoadmap: boolean) => Promise<{ warning?: string }>;
  onNavigate: (route: AppRoute) => void;
}

const INTEREST_OPTIONS = [
  'Applied AI & LLMs',
  'Full-Stack Web Systems',
  'Backend & Distributed Systems',
  'Data Science & Analytics',
  'Cloud & DevOps',
  'Developer Tools',
  'Cybersecurity',
  'Product Engineering',
];

const STRENGTH_OPTIONS = [
  'Fast prototyping & shipping',
  'Structured debugging & problem solving',
  'Frontend UI & UX craftsmanship',
  'Database & API modeling',
  'Technical writing & teamwork',
  'Analytical & mathematical reasoning',
];

const WEAKNESS_OPTIONS = [
  'System design & scalability',
  'Automated testing & CI',
  'Algorithms & timed coding speed',
  'Cloud deployment & Docker',
  'Resume impact quantification',
  'Public speaking & interviews',
];

const EDUCATION_LEVELS = [
  'B.S. / B.Tech Undergraduate',
  'M.S. / M.Tech Graduate',
  'Associate / Diploma',
  'Self-Taught / Bootcamp',
];

export function AssessmentView({
  workspace,
  onRunAssessment,
  onSelectCareerGoal,
  onNavigate,
}: AssessmentViewProps) {
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);

  // Step 1: Education & Skills
  const [educationLevel, setEducationLevel] = useState(EDUCATION_LEVELS[0]);
  const [branch, setBranch] = useState(
    workspace.profile.major.includes('·')
      ? workspace.profile.major.split('·')[1].trim()
      : workspace.profile.major || 'Computer Science & Engineering'
  );
  const [skillsText, setSkillsText] = useState(workspace.profile.skills.map((s) => s.name).join(', '));

  // Step 2: Interests & Work Style
  const [selectedInterests, setSelectedInterests] = useState<string[]>(
    workspace.profile.interests.length > 0
      ? workspace.profile.interests
      : ['Applied AI & LLMs', 'Full-Stack Web Systems']
  );
  const [customInterest, setCustomInterest] = useState('');
  const [workStyle, setWorkStyle] = useState('Product-focused engineering team with rapid shipping');

  // Step 3: Strengths & Weaknesses
  const [selectedStrengths, setSelectedStrengths] = useState<string[]>([
    'Fast prototyping & shipping',
    'Frontend UI & UX craftsmanship',
  ]);
  const [customStrength, setCustomStrength] = useState('');
  const [selectedWeaknesses, setSelectedWeaknesses] = useState<string[]>([
    'System design & scalability',
    'Automated testing & CI',
  ]);
  const [customWeakness, setCustomWeakness] = useState('');

  // Step 4: Career Goals
  const [careerGoals, setCareerGoals] = useState(workspace.profile.careerGoal);

  // UI state
  const [stepError, setStepError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [apiWarning, setApiWarning] = useState<string | null>(null);
  const [resultTab, setResultTab] = useState<'cards' | 'compare'>('cards');
  const [selectingRole, setSelectingRole] = useState<string | null>(null);
  const [goalBanner, setGoalBanner] = useState<string | null>(null);

  const result = workspace.lastAssessment;

  const toggleItem = useCallback((list: string[], setList: (next: string[]) => void, item: string) => {
    setList(list.includes(item) ? list.filter((x) => x !== item) : [...list, item]);
  }, []);

  const addCustomItem = useCallback(
    (value: string, setValue: (v: string) => void, list: string[], setList: (next: string[]) => void) => {
      const trimmed = value.trim();
      if (!trimmed) return;
      if (!list.includes(trimmed)) {
        setList([...list, trimmed]);
      }
      setValue('');
    },
    []
  );

  const validateStep = useCallback(
    (targetStep: number): boolean => {
      setStepError(null);
      if (targetStep === 1) {
        if (!educationLevel.trim() || branch.trim().length < 2) {
          setStepError('Enter your education level and branch/major to continue.');
          return false;
        }
        const skills = skillsText
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean);
        if (skills.length === 0) {
          setStepError('List at least one current skill or programming language.');
          return false;
        }
      }
      if (targetStep === 2 && selectedInterests.length === 0) {
        setStepError('Select or add at least one area of interest.');
        return false;
      }
      if (targetStep === 3) {
        if (selectedStrengths.length === 0) {
          setStepError('Select or add at least one strength.');
          return false;
        }
        if (selectedWeaknesses.length === 0) {
          setStepError('Select or add at least one weakness or growth area.');
          return false;
        }
      }
      if (targetStep === 4 && careerGoals.trim().length < 2) {
        setStepError('Describe your target career goal before running the assessment.');
        return false;
      }
      return true;
    },
    [branch, careerGoals, educationLevel, selectedInterests.length, selectedStrengths.length, selectedWeaknesses.length, skillsText]
  );

  const handleNext = useCallback(() => {
    if (validateStep(step) && step < 4) {
      setStep((prev) => (prev + 1) as 1 | 2 | 3 | 4);
    }
  }, [step, validateStep]);

  const handleRunAssessment = useCallback(async () => {
    if (!validateStep(4)) return;
    setStepError(null);
    setApiWarning(null);
    setGoalBanner(null);
    setLoading(true);
    try {
      const parsedSkills = skillsText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      const res = await onRunAssessment({
        interests: selectedInterests,
        strengths: selectedStrengths,
        weaknesses: selectedWeaknesses,
        educationLevel,
        branch: branch.trim(),
        careerGoals: careerGoals.trim(),
        preferredWorkStyle: workStyle,
        currentSkills: parsedSkills,
      });
      if (res.warning) {
        setApiWarning(res.warning);
      }
    } catch (err) {
      setStepError((err as Error).message || 'Could not complete career assessment.');
    } finally {
      setLoading(false);
    }
  }, [
    branch,
    careerGoals,
    educationLevel,
    onRunAssessment,
    selectedInterests,
    selectedStrengths,
    selectedWeaknesses,
    skillsText,
    validateStep,
    workStyle,
  ]);

  const handlePickGoal = useCallback(
    async (role: string) => {
      setSelectingRole(role);
      setGoalBanner(null);
      setStepError(null);
      try {
        const res = await onSelectCareerGoal(role, true);
        setGoalBanner(
          res.warning ||
            `Primary career goal set to "${role}" and a personalized 3-level Learning Roadmap has been generated.`
        );
      } catch (err) {
        setStepError((err as Error).message || 'Could not select career goal.');
      } finally {
        setSelectingRole(null);
      }
    },
    [onSelectCareerGoal]
  );

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="surface-card-accent rounded-2xl p-6 sm:p-7 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-violet-300 mb-2">
            <Compass className="h-5 w-5" aria-hidden="true" />
            <span className="text-xs font-semibold">Module 1 · AI Career Assessment</span>
          </div>
          <h2 className="font-display text-2xl font-bold text-white">
            Multi-Step Career Assessment & Path Comparison
          </h2>
          <p className="text-sm text-slate-300 mt-1 max-w-2xl">
            Answer 4 quick steps about your education, interests, strengths, weaknesses, and goals to unlock ranked
            career matches and generate your learning roadmap.
          </p>
        </div>
        <div className="font-mono text-xs text-slate-300 tabular-nums shrink-0">
          Active Goal: <span className="font-semibold text-white">{workspace.profile.careerGoal}</span>
        </div>
      </div>

      {/* Multi-Step Form */}
      <section className="surface-card rounded-2xl p-6 sm:p-7">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-5 mb-6 border-b border-slate-800/80">
          <nav aria-label="Assessment steps" className="flex flex-wrap items-center gap-2">
            {[
              { num: 1, label: '01. Education & Skills' },
              { num: 2, label: '02. Interests' },
              { num: 3, label: '03. Strengths & Gaps' },
              { num: 4, label: '04. Career Goals' },
            ].map((s) => (
              <button
                key={s.num}
                type="button"
                aria-current={step === s.num ? 'step' : undefined}
                onClick={() => {
                  if (s.num < step || validateStep(step)) {
                    setStepError(null);
                    setStep(s.num as 1 | 2 | 3 | 4);
                  }
                }}
                className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  step === s.num
                    ? 'bg-violet-600 text-white'
                    : step > s.num
                      ? 'bg-emerald-500/15 text-emerald-200 border border-emerald-400/40'
                      : 'bg-slate-900 text-slate-300 border border-slate-700 hover:text-white'
                }`}
              >
                {s.label}
              </button>
            ))}
          </nav>
          <span className="text-xs font-mono text-slate-300 tabular-nums">Step {step} of 4</span>
        </div>

        {stepError && <ErrorBanner className="mb-5">{stepError}</ErrorBanner>}

        {/* Step 1 */}
        {step === 1 && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div>
              <label htmlFor="edu-level-select" className="block text-xs font-medium text-slate-200 mb-1.5">
                Education Level
              </label>
              <select
                id="edu-level-select"
                value={educationLevel}
                onChange={(e) => setEducationLevel(e.target.value)}
                className="w-full rounded-xl border border-slate-600 bg-[#0A0F1F] px-3.5 py-2.5 text-sm text-white focus:border-violet-400"
              >
                {EDUCATION_LEVELS.map((lvl) => (
                  <option key={lvl} value={lvl}>
                    {lvl}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="edu-branch" className="block text-xs font-medium text-slate-200 mb-1.5">
                Branch / Major
              </label>
              <input
                id="edu-branch"
                type="text"
                value={branch}
                onChange={(e) => setBranch(e.target.value)}
                placeholder="e.g., Computer Science, Data Engineering, ECE"
                className="w-full rounded-xl border border-slate-600 bg-[#0A0F1F] px-3.5 py-2.5 text-sm text-white placeholder:text-slate-400 focus:border-violet-400"
              />
            </div>

            <div className="md:col-span-2">
              <label htmlFor="curr-skills" className="block text-xs font-medium text-slate-200 mb-1.5">
                Current Programming Languages & Technical Skills (comma-separated)
              </label>
              <input
                id="curr-skills"
                type="text"
                value={skillsText}
                onChange={(e) => setSkillsText(e.target.value)}
                placeholder="TypeScript, React, Python, SQL, Git"
                className="w-full rounded-xl border border-slate-600 bg-[#0A0F1F] px-3.5 py-2.5 text-sm text-white placeholder:text-slate-400 focus:border-violet-400"
              />
            </div>
          </div>
        )}

        {/* Step 2 */}
        {step === 2 && (
          <div className="space-y-5">
            <fieldset>
              <legend className="text-xs font-medium text-slate-200 mb-2.5">
                Select Technical & Career Interests
              </legend>
              <div className="flex flex-wrap gap-2">
                {Array.from(new Set([...INTEREST_OPTIONS, ...selectedInterests])).map((item) => {
                  const active = selectedInterests.includes(item);
                  return (
                    <button
                      key={item}
                      type="button"
                      aria-pressed={active}
                      onClick={() => toggleItem(selectedInterests, setSelectedInterests, item)}
                      className={`rounded-xl px-3.5 py-2 text-xs font-medium border transition-colors cursor-pointer ${
                        active
                          ? 'bg-violet-600/30 border-violet-400/60 text-white'
                          : 'bg-slate-900/70 border-slate-600 text-slate-300 hover:text-white'
                      }`}
                    >
                      {item}
                    </button>
                  );
                })}
              </div>
              <div className="mt-3 flex gap-2 max-w-md">
                <input
                  aria-label="Add custom interest"
                  type="text"
                  value={customInterest}
                  onChange={(e) => setCustomInterest(e.target.value)}
                  placeholder="Add custom interest..."
                  className="flex-1 rounded-xl border border-slate-600 bg-[#0A0F1F] px-3 py-2 text-xs text-white placeholder:text-slate-400 focus:border-violet-400"
                />
                <button
                  type="button"
                  onClick={() =>
                    addCustomItem(customInterest, setCustomInterest, selectedInterests, setSelectedInterests)
                  }
                  className="inline-flex items-center gap-1 rounded-xl border border-slate-600 px-3 py-2 text-xs font-semibold text-slate-100 hover:bg-slate-800 cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  Add
                </button>
              </div>
            </fieldset>

            <div>
              <label htmlFor="work-style" className="block text-xs font-medium text-slate-200 mb-1.5">
                Preferred Work Style
              </label>
              <select
                id="work-style"
                value={workStyle}
                onChange={(e) => setWorkStyle(e.target.value)}
                className="w-full rounded-xl border border-slate-600 bg-[#0A0F1F] px-3.5 py-2.5 text-sm text-white focus:border-violet-400"
              >
                <option>Product-focused engineering team with rapid shipping</option>
                <option>Applied AI / ML experimentation and prototyping</option>
                <option>Infrastructure, backend reliability, and systems scale</option>
                <option>Cross-functional startup builder wearing multiple hats</option>
              </select>
            </div>
          </div>
        )}

        {/* Step 3 */}
        {step === 3 && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <fieldset>
              <legend className="text-xs font-medium text-emerald-300 mb-2.5">Your Strengths</legend>
              <div className="flex flex-wrap gap-2">
                {Array.from(new Set([...STRENGTH_OPTIONS, ...selectedStrengths])).map((item) => {
                  const active = selectedStrengths.includes(item);
                  return (
                    <button
                      key={item}
                      type="button"
                      aria-pressed={active}
                      onClick={() => toggleItem(selectedStrengths, setSelectedStrengths, item)}
                      className={`rounded-xl px-3 py-2 text-xs font-medium border transition-colors text-left cursor-pointer ${
                        active
                          ? 'bg-emerald-500/20 border-emerald-400/50 text-emerald-100'
                          : 'bg-slate-900/70 border-slate-600 text-slate-300 hover:text-white'
                      }`}
                    >
                      {item}
                    </button>
                  );
                })}
              </div>
              <div className="mt-3 flex gap-2">
                <input
                  aria-label="Add custom strength"
                  type="text"
                  value={customStrength}
                  onChange={(e) => setCustomStrength(e.target.value)}
                  placeholder="Add custom strength..."
                  className="flex-1 rounded-xl border border-slate-600 bg-[#0A0F1F] px-3 py-2 text-xs text-white placeholder:text-slate-400 focus:border-violet-400"
                />
                <button
                  type="button"
                  onClick={() =>
                    addCustomItem(customStrength, setCustomStrength, selectedStrengths, setSelectedStrengths)
                  }
                  className="inline-flex items-center gap-1 rounded-xl border border-slate-600 px-3 py-2 text-xs font-semibold text-slate-100 hover:bg-slate-800 cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  Add
                </button>
              </div>
            </fieldset>

            <fieldset>
              <legend className="text-xs font-medium text-amber-300 mb-2.5">Weaknesses / Areas to Improve</legend>
              <div className="flex flex-wrap gap-2">
                {Array.from(new Set([...WEAKNESS_OPTIONS, ...selectedWeaknesses])).map((item) => {
                  const active = selectedWeaknesses.includes(item);
                  return (
                    <button
                      key={item}
                      type="button"
                      aria-pressed={active}
                      onClick={() => toggleItem(selectedWeaknesses, setSelectedWeaknesses, item)}
                      className={`rounded-xl px-3 py-2 text-xs font-medium border transition-colors text-left cursor-pointer ${
                        active
                          ? 'bg-amber-500/20 border-amber-400/50 text-amber-100'
                          : 'bg-slate-900/70 border-slate-600 text-slate-300 hover:text-white'
                      }`}
                    >
                      {item}
                    </button>
                  );
                })}
              </div>
              <div className="mt-3 flex gap-2">
                <input
                  aria-label="Add area to improve"
                  type="text"
                  value={customWeakness}
                  onChange={(e) => setCustomWeakness(e.target.value)}
                  placeholder="Add area to improve..."
                  className="flex-1 rounded-xl border border-slate-600 bg-[#0A0F1F] px-3 py-2 text-xs text-white placeholder:text-slate-400 focus:border-violet-400"
                />
                <button
                  type="button"
                  onClick={() =>
                    addCustomItem(customWeakness, setCustomWeakness, selectedWeaknesses, setSelectedWeaknesses)
                  }
                  className="inline-flex items-center gap-1 rounded-xl border border-slate-600 px-3 py-2 text-xs font-semibold text-slate-100 hover:bg-slate-800 cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  Add
                </button>
              </div>
            </fieldset>
          </div>
        )}

        {/* Step 4 */}
        {step === 4 && (
          <div className="space-y-5">
            <div>
              <label htmlFor="career-goals-input" className="block text-xs font-medium text-slate-300 mb-1.5">
                What career goal or target role are you aiming for?
              </label>
              <input
                id="career-goals-input"
                type="text"
                value={careerGoals}
                onChange={(e) => setCareerGoals(e.target.value)}
                placeholder="e.g., Full-Stack AI Engineer, ML Intern, Backend Platform Engineer"
                className="w-full rounded-xl border border-slate-600 bg-[#0A0F1F] px-4 py-3 text-sm text-white placeholder:text-slate-400 focus:border-violet-400"
              />
            </div>

            <div className="border-t border-slate-800/80 pt-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
              <div>
                <p className="text-slate-400 mb-1">Education</p>
                <p className="text-slate-100 font-medium">
                  {educationLevel} · {branch}
                </p>
              </div>
              <div>
                <p className="text-slate-400 mb-1">Interests ({selectedInterests.length})</p>
                <p className="text-slate-100">{selectedInterests.slice(0, 3).join(', ')}</p>
              </div>
              <div>
                <p className="text-slate-400 mb-1">Strengths ({selectedStrengths.length})</p>
                <p className="text-slate-100">{selectedStrengths.slice(0, 2).join(', ')}</p>
              </div>
              <div>
                <p className="text-slate-400 mb-1">Growth Areas ({selectedWeaknesses.length})</p>
                <p className="text-slate-100">{selectedWeaknesses.slice(0, 2).join(', ')}</p>
              </div>
            </div>
          </div>
        )}

        {/* Step Navigation */}
        <div className="mt-6 pt-5 border-t border-slate-800/80 flex items-center justify-between gap-4">
          <button
            type="button"
            disabled={step === 1 || loading}
            onClick={() => {
              setStepError(null);
              setStep((prev) => Math.max(1, prev - 1) as 1 | 2 | 3 | 4);
            }}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-700 px-4 py-2.5 text-xs font-semibold text-slate-200 hover:bg-slate-800 disabled:opacity-40 cursor-pointer"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            Previous
          </button>

          {step < 4 ? (
            <button
              type="button"
              onClick={handleNext}
              className="inline-flex items-center gap-2 rounded-xl bg-violet-600 px-5 py-2.5 text-xs font-semibold text-white hover:bg-violet-500 transition-colors cursor-pointer"
            >
              Continue
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          ) : (
            <button
              type="button"
              disabled={loading}
              onClick={() => void handleRunAssessment()}
              className="inline-flex items-center gap-2 rounded-xl bg-violet-600 px-5 py-2.5 text-xs font-semibold text-white hover:bg-violet-500 transition-colors disabled:opacity-60 cursor-pointer"
            >
              {loading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  Analyzing Responses...
                </>
              ) : (
                <>
                  <Sparkles className="h-4 w-4" aria-hidden="true" />
                  Analyze & Recommend Career Paths
                </>
              )}
            </button>
          )}
        </div>
      </section>

      {/* Warning / Fallback Banner */}
      {(apiWarning || result?.isSampleFallback) && (
        <div
          role="status"
          className="rounded-2xl border border-amber-500/40 bg-amber-950/35 px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
        >
          <div className="flex items-start gap-3">
            <AlertTriangle className="h-5 w-5 text-amber-300 shrink-0 mt-0.5" aria-hidden="true" />
            <div className="text-xs text-amber-100 leading-relaxed">
              <p className="font-semibold text-amber-200">
                Sample Career Results Active (External Gemini Unavailable)
              </p>
              <p className="mt-0.5">
                {apiWarning || result?.fallbackReason || 'Displaying structured sample recommendations.'}
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={loading}
            onClick={() => void handleRunAssessment()}
            className="rounded-xl border border-amber-400/40 bg-amber-500/15 px-3.5 py-2 text-xs font-semibold text-amber-100 hover:bg-amber-500/25 whitespace-nowrap shrink-0 cursor-pointer"
          >
            Retry Live AI
          </button>
        </div>
      )}

      {/* Goal Selected Confirmation Banner */}
      {goalBanner && (
        <div
          role="status"
          className="rounded-2xl border border-emerald-400/50 bg-emerald-950/40 px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
        >
          <div className="flex items-center gap-2.5 text-xs text-emerald-100">
            <CheckCircle2 className="h-4 w-4 text-emerald-300 shrink-0" aria-hidden="true" />
            <span>{goalBanner}</span>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('roadmap')}
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-700 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-600 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Map className="h-3.5 w-3.5" aria-hidden="true" />
            View Learning Roadmap
          </button>
        </div>
      )}

      {result && (
        <AssessmentResultsPanel
          result={result}
          activeCareerGoal={workspace.profile.careerGoal}
          resultTab={resultTab}
          onChangeResultTab={setResultTab}
          selectingRole={selectingRole}
          onSelectGoal={(role) => void handlePickGoal(role)}
        />
      )}
    </div>
  );
}
