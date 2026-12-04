import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState, type ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { AssessmentView } from '../components/AssessmentView';
import { ProjectsView } from '../components/ProjectsView';
import { RoadmapView } from '../components/RoadmapView';
import { SkillGapView } from '../components/SkillGapView';
import type { AssessmentResult, ProjectStatus, StudentWorkspace } from '../types';
import { createTestWorkspace } from './fixtures';

vi.mock('recharts', async (importOriginal) => {
  const actual = await importOriginal<typeof import('recharts')>();
  return {
    ...actual,
    ResponsiveContainer: ({ children }: { children: ReactNode }) => (
      <div data-testid="mock-responsive-container" style={{ width: 600, height: 300 }}>
        {children}
      </div>
    ),
  };
});

describe('Modules 1–4: Assessment, Roadmap, Skill Gaps & Projects', () => {
  it('validates multi-step Assessment, renders sample fallback warning, compares paths, and sets goal', async () => {
    const user = userEvent.setup();
    const initial = createTestWorkspace();
    const fallbackResult: AssessmentResult = {
      ...initial.lastAssessment!,
      isSampleFallback: true,
      fallbackReason: 'Gemini API key unavailable',
    };

    const onRunAssessment = vi.fn().mockResolvedValue({
      result: fallbackResult,
      warning: 'Live Gemini analysis failed. Showing labeled sample career results.',
    });
    const onSelectCareerGoal = vi.fn().mockResolvedValue({});
    const onNavigate = vi.fn();

    function AssessmentHarness() {
      const [ws, setWs] = useState<StudentWorkspace>(initial);
      return (
        <AssessmentView
          workspace={ws}
          onRunAssessment={async (payload) => {
            const res = await onRunAssessment(payload);
            setWs((prev) => ({ ...prev, lastAssessment: res.result }));
            return res;
          }}
          onSelectCareerGoal={async (goal, gen) => {
            const res = await onSelectCareerGoal(goal, gen);
            setWs((prev) => ({
              ...prev,
              profile: { ...prev.profile, careerGoal: goal },
            }));
            return res;
          }}
          onNavigate={onNavigate}
        />
      );
    }

    render(<AssessmentHarness />);

    // Step 1 validation when branch cleared
    const branchInput = screen.getByLabelText(/branch \/ major/i);
    await user.clear(branchInput);
    await user.click(screen.getByRole('button', { name: /continue/i }));
    expect(screen.getByRole('alert')).toHaveTextContent(/education level and branch/i);

    await user.type(branchInput, 'Computer Science');
    await user.click(screen.getByRole('button', { name: /continue/i }));
    expect(screen.getByText(/step 2 of 4/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /continue/i }));
    expect(screen.getByText(/step 3 of 4/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /continue/i }));
    expect(screen.getByText(/step 4 of 4/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /analyze & recommend career paths/i }));

    await waitFor(() => {
      expect(screen.getByText(/sample career results active/i)).toBeInTheDocument();
    });

    // Switch to Career Path Comparison view
    const compareTab = screen.getByRole('tab', { name: /career path comparison/i });
    await user.click(compareTab);
    expect(compareTab).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('table')).toBeInTheDocument();

    // Select a different goal from comparison table
    const selectBtns = screen.getAllByRole('button', { name: /^select goal$/i });
    await user.click(selectBtns[0]);

    await waitFor(() => {
      expect(onSelectCareerGoal).toHaveBeenCalledWith('Product Software Engineer', true);
    });
    expect(screen.getByText(/primary career goal set to "product software engineer"/i)).toBeInTheDocument();
  });

  it('toggles Learning Roadmap milestones and updates completion progress & readiness score', async () => {
    const user = userEvent.setup();
    const initial = createTestWorkspace();

    function RoadmapHarness() {
      const [ws, setWs] = useState<StudentWorkspace>(initial);
      const handleToggle = async (milestoneId: string) => {
        setWs((prev) => {
          const nextRoadmap = prev.roadmap.map((phase) => ({
            ...phase,
            milestones: phase.milestones.map((m) => (m.id === milestoneId ? { ...m, completed: !m.completed } : m)),
          }));
          const all = nextRoadmap.flatMap((p) => p.milestones);
          const done = all.filter((m) => m.completed).length;
          const pct = Math.round((done / all.length) * 100);
          return {
            ...prev,
            roadmap: nextRoadmap,
            profile: {
              ...prev.profile,
              learningProgress: pct,
              readinessScore: prev.profile.readinessScore + 4,
            },
          };
        });
      };

      return (
        <RoadmapView
          workspace={ws}
          onToggleMilestone={handleToggle}
          onGenerateRoadmap={vi.fn().mockResolvedValue({})}
        />
      );
    }

    render(<RoadmapHarness />);

    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '38');

    const toggleBtn = screen.getByRole('button', {
      name: /toggle milestone write integration tests for critical auth routes/i,
    });
    await user.click(toggleBtn);

    await waitFor(() => {
      expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '67');
    });
    expect(screen.getByText('78 / 100')).toBeInTheDocument();

    // Filter to Intermediate only
    await user.click(screen.getByRole('button', { name: /^intermediate$/i }));
    expect(screen.getByText(/applied ai workflows/i)).toBeInTheDocument();
    expect(screen.queryByText(/core programming & data foundations/i)).not.toBeInTheDocument();
  });

  it('filters Skill Gap priorities, toggles Bar/Radar chart mode, and renders accessible chart table', async () => {
    const user = userEvent.setup();
    const ws = createTestWorkspace();

    render(
      <SkillGapView
        workspace={ws}
        onAnalyzeSkillGaps={vi.fn().mockResolvedValue({})}
        onNavigate={vi.fn()}
      />
    );

    expect(screen.getByRole('region', { name: /skill readiness chart/i })).toBeInTheDocument();
    expect(screen.getByRole('table')).toHaveClass('sr-only');

    const barBtn = screen.getByRole('button', { name: /bar chart/i });
    await user.click(barBtn);
    expect(barBtn).toHaveAttribute('aria-pressed', 'true');

    // Filter by Low priority
    await user.click(screen.getByRole('button', { name: /^low$/i }));
    const rows = screen.getAllByRole('row');
    // 1 header row + 1 Low priority data row
    expect(rows.length).toBe(2);
    expect(screen.getByText(/25% \/ 88%|78% \/ 88%/i)).toBeInTheDocument();
  });

  it('updates Project status to Completed, recalculates readiness, and manages Implementation Drawer with Escape', async () => {
    const user = userEvent.setup();
    const initial = createTestWorkspace();

    function ProjectsHarness() {
      const [ws, setWs] = useState<StudentWorkspace>(initial);
      const handleStatus = async (projectId: string, status: ProjectStatus) => {
        setWs((prev) => ({
          ...prev,
          projects: prev.projects.map((p) => (p.id === projectId ? { ...p, status } : p)),
          profile: {
            ...prev.profile,
            readinessScore: status === 'completed' ? prev.profile.readinessScore + 4 : prev.profile.readinessScore,
          },
        }));
      };
      return (
        <ProjectsView
          workspace={ws}
          onToggleSave={vi.fn().mockResolvedValue(undefined)}
          onSetStatus={handleStatus}
          onGenerateProjects={vi.fn().mockResolvedValue({})}
        />
      );
    }

    render(<ProjectsHarness />);

    expect(screen.getByText('74 / 100')).toBeInTheDocument();

    // Open Implementation Steps drawer for Distributed Study & Mock Interview Hub
    const stepsBtns = screen.getAllByRole('button', { name: /implementation steps/i });
    await user.click(stepsBtns[1]);

    const dialog = screen.getByRole('dialog');
    expect(dialog).toHaveAttribute('aria-modal', 'true');
    expect(screen.getByText(/step-by-step implementation guide/i)).toBeInTheDocument();

    // Mark Completed from inside drawer
    const drawerGroup = screen.getByRole('group', {
      name: /update status for distributed study & mock interview hub/i,
    });
    const completedBtn = drawerGroup.querySelectorAll('button')[2];
    await user.click(completedBtn);

    await waitFor(() => {
      expect(screen.getByText('78 / 100')).toBeInTheDocument();
    });
    expect(screen.getByRole('status')).toHaveTextContent(/marked completed/i);

    // Close drawer with Escape and restore focus to trigger button
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(stepsBtns[1]).toHaveFocus();
  });
});
