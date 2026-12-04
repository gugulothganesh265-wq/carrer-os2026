/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */
import { Suspense, lazy, useCallback, useState } from 'react';
import { api } from './lib/api';
import type { AppRoute, ProjectStatus, StudentWorkspace, UserProfile } from './types';
import { LandingView } from './components/LandingView';
import { AuthView } from './components/AuthView';
import { SidebarLayout } from './components/SidebarLayout';
import { ModuleSkeleton } from './components/common/StatusBanner';

const DashboardView = lazy(() => import('./components/DashboardView').then((m) => ({ default: m.DashboardView })));
const AssessmentView = lazy(() => import('./components/AssessmentView').then((m) => ({ default: m.AssessmentView })));
const RoadmapView = lazy(() => import('./components/RoadmapView').then((m) => ({ default: m.RoadmapView })));
const SkillGapView = lazy(() => import('./components/SkillGapView').then((m) => ({ default: m.SkillGapView })));
const ProjectsView = lazy(() => import('./components/ProjectsView').then((m) => ({ default: m.ProjectsView })));
const HackathonsView = lazy(() => import('./components/HackathonsView').then((m) => ({ default: m.HackathonsView })));
const InternshipsView = lazy(() =>
  import('./components/InternshipsView').then((m) => ({ default: m.InternshipsView }))
);
const ResumeInterviewView = lazy(() =>
  import('./components/ResumeInterviewView').then((m) => ({ default: m.ResumeInterviewView }))
);
const AssistantView = lazy(() => import('./components/AssistantView').then((m) => ({ default: m.AssistantView })));
const ProfileView = lazy(() => import('./components/ProfileView').then((m) => ({ default: m.ProfileView })));

type ScreenMode = 'landing' | 'auth' | 'workspace';

export default function App() {
  const [screen, setScreen] = useState<ScreenMode>('landing');
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');
  const [activeRoute, setActiveRoute] = useState<AppRoute>('dashboard');

  const [token, setToken] = useState<string | null>(null);
  const [workspace, setWorkspace] = useState<StudentWorkspace | null>(null);
  const [demoLoading, setDemoLoading] = useState(false);
  const [globalError, setGlobalError] = useState<string | null>(null);

  const handleStartAuth = useCallback((mode: 'login' | 'register') => {
    setAuthMode(mode);
    setGlobalError(null);
    setScreen('auth');
  }, []);

  const handleLogin = useCallback(async (email: string, password: string) => {
    const res = await api.login({ email, password });
    setToken(res.token);
    setWorkspace(res.workspace);
    setActiveRoute('dashboard');
    setScreen('workspace');
  }, []);

  const handleRegister = useCallback(
    async (payload: {
      name: string;
      email: string;
      password: string;
      university: string;
      major: string;
      graduationYear: string;
      careerGoal: string;
    }) => {
      const res = await api.register(payload);
      setToken(res.token);
      setWorkspace(res.workspace);
      setActiveRoute('dashboard');
      setScreen('workspace');
    },
    []
  );

  const handleTryDemo = useCallback(async () => {
    setGlobalError(null);
    setDemoLoading(true);
    try {
      const res = await api.loginDemo();
      setToken(res.token);
      setWorkspace(res.workspace);
      setActiveRoute('dashboard');
      setScreen('workspace');
    } catch (err) {
      setGlobalError((err as Error).message || 'Could not launch demo workspace.');
    } finally {
      setDemoLoading(false);
    }
  }, []);

  const handleSignOut = useCallback(() => {
    setToken(null);
    setWorkspace(null);
    setActiveRoute('dashboard');
    setScreen('landing');
  }, []);

  const handleAddTask = useCallback(
    async (payload: { title: string; category: string; estimatedMinutes: number; dueLabel: string }) => {
      if (!token) return;
      const res = await api.addTask(token, payload);
      setWorkspace(res.workspace);
    },
    [token]
  );

  const handleToggleTask = useCallback(
    async (taskId: string) => {
      if (!token) return;
      const res = await api.toggleTask(token, taskId);
      setWorkspace(res.workspace);
    },
    [token]
  );

  const handleDeleteTask = useCallback(
    async (taskId: string) => {
      if (!token) return;
      const res = await api.deleteTask(token, taskId);
      setWorkspace(res.workspace);
    },
    [token]
  );

  const handleHackathonBookmark = useCallback(
    async (id: string) => {
      if (!token) return;
      const res = await api.hackathonAction(token, id, 'bookmark');
      setWorkspace(res.workspace);
    },
    [token]
  );

  const handleInternshipBookmark = useCallback(
    async (id: string) => {
      if (!token) return;
      const res = await api.internshipAction(token, id, 'bookmark');
      setWorkspace(res.workspace);
    },
    [token]
  );

  const handleRunAssessment = useCallback(
    async (payload: Parameters<typeof api.runAssessment>[1]) => {
      const res = await api.runAssessment(token!, payload);
      setWorkspace(res.workspace);
      return { result: res.result, warning: res.warning };
    },
    [token]
  );

  const handleSelectCareerGoal = useCallback(
    async (careerGoal: string, generateRoadmap: boolean) => {
      const res = await api.selectCareerGoal(token!, { careerGoal, generateRoadmap });
      setWorkspace(res.workspace);
      return { warning: res.warning };
    },
    [token]
  );

  const handleToggleMilestone = useCallback(
    async (id: string) => {
      if (!token) return;
      const res = await api.toggleMilestone(token, id);
      setWorkspace(res.workspace);
    },
    [token]
  );

  const handleGenerateRoadmap = useCallback(
    async (payload: { careerGoal: string; weeklyHours: number; timeframeWeeks: number }) => {
      const res = await api.generateRoadmap(token!, payload);
      setWorkspace(res.workspace);
      return { warning: res.warning };
    },
    [token]
  );

  const handleAnalyzeSkillGaps = useCallback(
    async (payload: { targetRole: string; skills: { name: string; level: number }[] }) => {
      const res = await api.analyzeSkillGaps(token!, payload);
      setWorkspace(res.workspace);
      return { warning: res.warning };
    },
    [token]
  );

  const handleToggleProjectSave = useCallback(
    async (id: string) => {
      if (!token) return;
      const res = await api.toggleProjectSave(token, id);
      setWorkspace(res.workspace);
    },
    [token]
  );

  const handleSetProjectStatus = useCallback(
    async (id: string, status: ProjectStatus) => {
      if (!token) return;
      const res = await api.setProjectStatus(token, id, status);
      setWorkspace(res.workspace);
    },
    [token]
  );

  const handleGenerateProjects = useCallback(
    async (payload: { careerGoal: string; focusTopic: string }) => {
      const res = await api.generateProjects(token!, payload);
      setWorkspace(res.workspace);
      return { warning: res.warning };
    },
    [token]
  );

  const handleHackathonAction = useCallback(
    async (id: string, action: 'bookmark' | 'apply') => {
      if (!token) return;
      const res = await api.hackathonAction(token, id, action);
      setWorkspace(res.workspace);
    },
    [token]
  );

  const handleRefreshHackathons = useCallback(async () => {
    const res = await api.refreshHackathons(token!);
    setWorkspace(res.workspace);
    return { source: res.source, warning: res.warning };
  }, [token]);

  const handleInternshipAction = useCallback(
    async (id: string, action: 'bookmark' | 'apply') => {
      if (!token) return;
      const res = await api.internshipAction(token, id, action);
      setWorkspace(res.workspace);
    },
    [token]
  );

  const handleRefreshInternships = useCallback(async () => {
    const res = await api.refreshInternships(token!);
    setWorkspace(res.workspace);
    return { warning: res.warning };
  }, [token]);

  const handleBuildResume = useCallback(
    async (payload: { targetRole: string; highlightNote?: string }) => {
      const res = await api.buildTailoredResume(token!, payload);
      setWorkspace(res.workspace);
      return { resume: res.resume, warning: res.warning };
    },
    [token]
  );

  const handleReviewResume = useCallback(
    async (payload: { targetRole: string; resumeText: string }) => {
      const res = await api.reviewResume(token!, payload);
      setWorkspace(res.workspace);
      return { review: res.review, warning: res.warning };
    },
    [token]
  );

  const handleGenerateQuestions = useCallback(
    async (payload: { targetRole: string; focusArea: string }) => {
      const res = await api.generateInterviewQuestions(token!, payload);
      return { pack: res.pack, warning: res.warning };
    },
    [token]
  );

  const handleEvaluateAnswer = useCallback(
    async (payload: { question: string; answer: string; targetRole: string }) => {
      const res = await api.evaluateInterviewAnswer(token!, payload);
      setWorkspace(res.workspace);
      return { feedback: res.feedback, warning: res.warning };
    },
    [token]
  );

  const handleAskAssistant = useCallback(
    async (message: string) => {
      const res = await api.askAssistant(token!, message);
      setWorkspace(res.workspace);
      return { warning: res.warning };
    },
    [token]
  );

  const handleResetAssistant = useCallback(async () => {
    if (!token) return;
    const res = await api.resetAssistant(token);
    setWorkspace(res.workspace);
  }, [token]);

  const handleSaveProfile = useCallback(
    async (payload: Partial<UserProfile>) => {
      if (!token) return;
      const res = await api.updateProfile(token, payload);
      setWorkspace(res.workspace);
    },
    [token]
  );

  if (screen === 'landing') {
    return (
      <>
        {globalError && (
          <div
            role="alert"
            className="bg-rose-950/90 border-b border-rose-400/50 px-6 py-2.5 text-center text-xs text-rose-100"
          >
            {globalError}
          </div>
        )}
        <LandingView
          isAuthenticated={Boolean(token && workspace)}
          onStartAuth={handleStartAuth}
          onTryDemo={handleTryDemo}
          onOpenWorkspace={() => setScreen('workspace')}
          demoLoading={demoLoading}
        />
      </>
    );
  }

  if (screen === 'auth' || !token || !workspace) {
    return (
      <AuthView
        initialMode={authMode}
        onBackToLanding={() => setScreen('landing')}
        onLogin={handleLogin}
        onRegister={handleRegister}
        onTryDemo={handleTryDemo}
      />
    );
  }

  return (
    <SidebarLayout
      activeRoute={activeRoute}
      onNavigate={setActiveRoute}
      onOpenLanding={() => setScreen('landing')}
      onSignOut={handleSignOut}
      profile={workspace.profile}
    >
      <Suspense fallback={<ModuleSkeleton />}>
        {activeRoute === 'dashboard' && (
          <DashboardView
            workspace={workspace}
            onNavigate={setActiveRoute}
            onAddTask={handleAddTask}
            onToggleTask={handleToggleTask}
            onDeleteTask={handleDeleteTask}
            onHackathonBookmark={handleHackathonBookmark}
            onInternshipBookmark={handleInternshipBookmark}
          />
        )}

        {activeRoute === 'assessment' && (
          <AssessmentView
            workspace={workspace}
            onRunAssessment={handleRunAssessment}
            onSelectCareerGoal={handleSelectCareerGoal}
            onNavigate={setActiveRoute}
          />
        )}

        {activeRoute === 'roadmap' && (
          <RoadmapView
            workspace={workspace}
            onToggleMilestone={handleToggleMilestone}
            onGenerateRoadmap={handleGenerateRoadmap}
          />
        )}

        {activeRoute === 'skill-gap' && (
          <SkillGapView
            workspace={workspace}
            onAnalyzeSkillGaps={handleAnalyzeSkillGaps}
            onNavigate={setActiveRoute}
          />
        )}

        {activeRoute === 'projects' && (
          <ProjectsView
            workspace={workspace}
            onToggleSave={handleToggleProjectSave}
            onSetStatus={handleSetProjectStatus}
            onGenerateProjects={handleGenerateProjects}
          />
        )}

        {activeRoute === 'hackathons' && (
          <HackathonsView
            workspace={workspace}
            onAction={handleHackathonAction}
            onRefresh={handleRefreshHackathons}
          />
        )}

        {activeRoute === 'internships' && (
          <InternshipsView
            workspace={workspace}
            onAction={handleInternshipAction}
            onRefresh={handleRefreshInternships}
          />
        )}

        {activeRoute === 'resume-interview' && (
          <ResumeInterviewView
            workspace={workspace}
            onBuildResume={handleBuildResume}
            onReviewResume={handleReviewResume}
            onGenerateQuestions={handleGenerateQuestions}
            onEvaluateAnswer={handleEvaluateAnswer}
          />
        )}

        {activeRoute === 'assistant' && (
          <AssistantView
            workspace={workspace}
            onSendMessage={handleAskAssistant}
            onResetChat={handleResetAssistant}
            onNavigate={setActiveRoute}
          />
        )}

        {activeRoute === 'profile' && (
          <ProfileView workspace={workspace} onSaveProfile={handleSaveProfile} />
        )}
      </Suspense>
    </SidebarLayout>
  );
}
