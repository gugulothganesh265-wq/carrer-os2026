/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */
import { useState } from 'react';
import { api } from './lib/api';
import type { AppRoute, StudentWorkspace } from './types';
import { LandingView } from './components/LandingView';
import { AuthView } from './components/AuthView';
import { SidebarLayout } from './components/SidebarLayout';
import { DashboardView } from './components/DashboardView';
import { AssessmentView } from './components/AssessmentView';
import { RoadmapView } from './components/RoadmapView';
import { SkillGapView } from './components/SkillGapView';
import { ProjectsView } from './components/ProjectsView';
import { HackathonsView } from './components/HackathonsView';
import { InternshipsView } from './components/InternshipsView';
import { ResumeInterviewView } from './components/ResumeInterviewView';
import { AssistantView } from './components/AssistantView';
import { ProfileView } from './components/ProfileView';

type ScreenMode = 'landing' | 'auth' | 'workspace';

export default function App() {
  const [screen, setScreen] = useState<ScreenMode>('landing');
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');
  const [activeRoute, setActiveRoute] = useState<AppRoute>('dashboard');

  const [token, setToken] = useState<string | null>(null);
  const [workspace, setWorkspace] = useState<StudentWorkspace | null>(null);
  const [demoLoading, setDemoLoading] = useState(false);
  const [globalError, setGlobalError] = useState<string | null>(null);

  const handleStartAuth = (mode: 'login' | 'register') => {
    setAuthMode(mode);
    setGlobalError(null);
    setScreen('auth');
  };

  const handleLogin = async (email: string, password: string) => {
    const res = await api.login({ email, password });
    setToken(res.token);
    setWorkspace(res.workspace);
    setActiveRoute('dashboard');
    setScreen('workspace');
  };

  const handleRegister = async (payload: {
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
  };

  const handleTryDemo = async () => {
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
  };

  const handleSignOut = () => {
    setToken(null);
    setWorkspace(null);
    setActiveRoute('dashboard');
    setScreen('landing');
  };

  if (screen === 'landing') {
    return (
      <>
        {globalError && (
          <div className="bg-rose-950/90 border-b border-rose-500/40 px-6 py-2.5 text-center text-xs text-rose-200">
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
      {activeRoute === 'dashboard' && (
        <DashboardView
          workspace={workspace}
          onNavigate={setActiveRoute}
          onAddTask={async (payload) => {
            const res = await api.addTask(token, payload);
            setWorkspace(res.workspace);
          }}
          onToggleTask={async (taskId) => {
            const res = await api.toggleTask(token, taskId);
            setWorkspace(res.workspace);
          }}
          onDeleteTask={async (taskId) => {
            const res = await api.deleteTask(token, taskId);
            setWorkspace(res.workspace);
          }}
          onHackathonBookmark={async (id) => {
            const res = await api.hackathonAction(token, id, 'bookmark');
            setWorkspace(res.workspace);
          }}
          onInternshipBookmark={async (id) => {
            const res = await api.internshipAction(token, id, 'bookmark');
            setWorkspace(res.workspace);
          }}
        />
      )}

      {activeRoute === 'assessment' && (
        <AssessmentView
          workspace={workspace}
          onRunAssessment={async (payload) => {
            const res = await api.runAssessment(token, payload);
            setWorkspace(res.workspace);
            return { result: res.result, warning: res.warning };
          }}
          onSelectCareerGoal={async (careerGoal, generateRoadmap) => {
            const res = await api.selectCareerGoal(token, { careerGoal, generateRoadmap });
            setWorkspace(res.workspace);
            return { warning: res.warning };
          }}
          onNavigate={setActiveRoute}
        />
      )}

      {activeRoute === 'roadmap' && (
        <RoadmapView
          workspace={workspace}
          onToggleMilestone={async (id) => {
            const res = await api.toggleMilestone(token, id);
            setWorkspace(res.workspace);
          }}
          onGenerateRoadmap={async (payload) => {
            const res = await api.generateRoadmap(token, payload);
            setWorkspace(res.workspace);
            return { warning: res.warning };
          }}
        />
      )}

      {activeRoute === 'skill-gap' && (
        <SkillGapView
          workspace={workspace}
          onAnalyzeSkillGaps={async (payload) => {
            const res = await api.analyzeSkillGaps(token, payload);
            setWorkspace(res.workspace);
            return { warning: res.warning };
          }}
          onNavigate={setActiveRoute}
        />
      )}

      {activeRoute === 'projects' && (
        <ProjectsView
          workspace={workspace}
          onToggleSave={async (id) => {
            const res = await api.toggleProjectSave(token, id);
            setWorkspace(res.workspace);
          }}
          onSetStatus={async (id, status) => {
            const res = await api.setProjectStatus(token, id, status);
            setWorkspace(res.workspace);
          }}
          onGenerateProjects={async (payload) => {
            const res = await api.generateProjects(token, payload);
            setWorkspace(res.workspace);
            return { warning: res.warning };
          }}
        />
      )}

      {activeRoute === 'hackathons' && (
        <HackathonsView
          workspace={workspace}
          onAction={async (id, action) => {
            const res = await api.hackathonAction(token, id, action);
            setWorkspace(res.workspace);
          }}
          onRefresh={async () => {
            const res = await api.refreshHackathons(token);
            setWorkspace(res.workspace);
            return { source: res.source, warning: res.warning };
          }}
        />
      )}

      {activeRoute === 'internships' && (
        <InternshipsView
          workspace={workspace}
          onAction={async (id, action) => {
            const res = await api.internshipAction(token, id, action);
            setWorkspace(res.workspace);
          }}
          onRefresh={async () => {
            const res = await api.refreshInternships(token);
            setWorkspace(res.workspace);
            return { warning: res.warning };
          }}
        />
      )}

      {activeRoute === 'resume-interview' && (
        <ResumeInterviewView
          workspace={workspace}
          onBuildResume={async (payload) => {
            const res = await api.buildTailoredResume(token, payload);
            setWorkspace(res.workspace);
            return { resume: res.resume, warning: res.warning };
          }}
          onReviewResume={async (payload) => {
            const res = await api.reviewResume(token, payload);
            setWorkspace(res.workspace);
            return { review: res.review, warning: res.warning };
          }}
          onGenerateQuestions={async (payload) => {
            const res = await api.generateInterviewQuestions(token, payload);
            return { pack: res.pack, warning: res.warning };
          }}
          onEvaluateAnswer={async (payload) => {
            const res = await api.evaluateInterviewAnswer(token, payload);
            setWorkspace(res.workspace);
            return { feedback: res.feedback, warning: res.warning };
          }}
        />
      )}

      {activeRoute === 'assistant' && (
        <AssistantView
          workspace={workspace}
          onSendMessage={async (message) => {
            const res = await api.askAssistant(token, message);
            setWorkspace(res.workspace);
            return { warning: res.warning };
          }}
          onResetChat={async () => {
            const res = await api.resetAssistant(token);
            setWorkspace(res.workspace);
          }}
          onNavigate={setActiveRoute}
        />
      )}

      {activeRoute === 'profile' && (
        <ProfileView
          workspace={workspace}
          onSaveProfile={async (payload) => {
            const res = await api.updateProfile(token, payload);
            setWorkspace(res.workspace);
          }}
        />
      )}
    </SidebarLayout>
  );
}
