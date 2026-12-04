import { useCallback, useEffect, useMemo, useState } from 'react';
import { FileText } from 'lucide-react';
import type {
  GeneratedResume,
  InterviewFeedback,
  InterviewQuestionPack,
  ResumeReviewResult,
  StudentWorkspace,
} from '../types';
import { MockInterviewTab } from './resume/MockInterviewTab';
import { ResumeAnalyzerTab } from './resume/ResumeAnalyzerTab';
import { ResumeBuilderTab } from './resume/ResumeBuilderTab';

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

export function ResumeInterviewView({
  workspace,
  onBuildResume,
  onReviewResume,
  onGenerateQuestions,
  onEvaluateAnswer,
}: ResumeInterviewViewProps) {
  const [activeTab, setActiveTab] = useState<'builder' | 'analyzer' | 'interview'>('builder');
  const [targetRole, setTargetRole] = useState(workspace.profile.careerGoal);
  const [generatedResume, setGeneratedResume] = useState<GeneratedResume | null>(
    workspace.lastGeneratedResume ?? null
  );
  const [resumeText, setResumeText] = useState(workspace.lastGeneratedResume?.plainTextResume || SAMPLE_RESUME);
  const [uploadedFileName, setUploadedFileName] = useState<string | null>(null);

  useEffect(() => {
    setTargetRole(workspace.profile.careerGoal);
  }, [workspace.profile.careerGoal]);

  const activeProjectsCount = useMemo(
    () => workspace.projects.filter((p) => p.status === 'completed' || p.status === 'in_progress').length,
    [workspace.projects]
  );

  const completedMilestonesCount = useMemo(
    () => workspace.roadmap.flatMap((p) => p.milestones).filter((m) => m.completed).length,
    [workspace.roadmap]
  );

  const handleSendToAnalyzer = useCallback((plainText: string) => {
    setResumeText(plainText);
    setUploadedFileName('Generated ATS Draft');
    setActiveTab('analyzer');
  }, []);

  return (
    <div className="space-y-6">
      <div className="surface-card-accent rounded-2xl p-6 sm:p-7 flex flex-col xl:flex-row xl:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-violet-300 mb-2">
            <FileText className="h-5 w-5" aria-hidden="true" />
            <span className="text-xs font-semibold">Module 7 · Resume & Interview Prep</span>
          </div>
          <h2 className="font-display text-2xl font-bold text-white">ATS Resume Studio & Interview Simulator</h2>
          <p className="text-sm text-slate-300 mt-1">
            Tailored to <span className="text-white font-medium">{workspace.profile.careerGoal}</span> using{' '}
            {workspace.profile.skills.length} skills, {completedMilestonesCount} roadmap milestones, and{' '}
            {activeProjectsCount} active/completed projects.
          </p>
        </div>

        <div
          role="tablist"
          aria-label="Resume and interview preparation tools"
          className="flex flex-wrap items-center gap-1 p-1 rounded-xl bg-slate-900 border border-slate-700 w-fit shrink-0"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'builder'}
            onClick={() => setActiveTab('builder')}
            className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeTab === 'builder' ? 'bg-violet-600 text-white' : 'text-slate-300 hover:text-white'
            }`}
          >
            ATS Resume Builder
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'analyzer'}
            onClick={() => setActiveTab('analyzer')}
            className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeTab === 'analyzer' ? 'bg-violet-600 text-white' : 'text-slate-300 hover:text-white'
            }`}
          >
            ATS Resume Analyzer
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'interview'}
            onClick={() => setActiveTab('interview')}
            className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeTab === 'interview' ? 'bg-violet-600 text-white' : 'text-slate-300 hover:text-white'
            }`}
          >
            Mock Interview Simulator
          </button>
        </div>
      </div>

      {activeTab === 'builder' && (
        <ResumeBuilderTab
          workspace={workspace}
          targetRole={targetRole}
          onChangeTargetRole={setTargetRole}
          activeProjectsCount={activeProjectsCount}
          generatedResume={generatedResume}
          onGeneratedResume={setGeneratedResume}
          onBuildResume={onBuildResume}
          onSendToAnalyzer={handleSendToAnalyzer}
        />
      )}

      {activeTab === 'analyzer' && (
        <ResumeAnalyzerTab
          targetRole={targetRole}
          onChangeTargetRole={setTargetRole}
          defaultCareerGoal={workspace.profile.careerGoal}
          resumeText={resumeText}
          onChangeResumeText={setResumeText}
          uploadedFileName={uploadedFileName}
          onChangeUploadedFileName={setUploadedFileName}
          onReviewResume={onReviewResume}
        />
      )}

      {activeTab === 'interview' && (
        <MockInterviewTab
          targetRole={targetRole}
          onChangeTargetRole={setTargetRole}
          defaultCareerGoal={workspace.profile.careerGoal}
          onGenerateQuestions={onGenerateQuestions}
          onEvaluateAnswer={onEvaluateAnswer}
        />
      )}
    </div>
  );
}
