import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState, type ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { AssistantView } from '../components/AssistantView';
import { DashboardView } from '../components/DashboardView';
import { HackathonsView } from '../components/HackathonsView';
import { InternshipsView } from '../components/InternshipsView';
import { ResumeInterviewView } from '../components/ResumeInterviewView';
import type { StudentWorkspace } from '../types';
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

describe('Modules 5–8: Hackathons, Internships, Resume/Interview Prep & AI Assistant', () => {
  it('filters Hackathons by mode & domain and syncs bookmarked deadlines to Dashboard Smart Notifications', async () => {
    const user = userEvent.setup();
    const initial = createTestWorkspace();

    function HackDashboardHarness() {
      const [ws, setWs] = useState<StudentWorkspace>(initial);
      return (
        <div>
          <div data-testid="hackathons-panel">
            <HackathonsView
              workspace={ws}
              onAction={async (id, action) => {
                setWs((prev) => ({
                  ...prev,
                  hackathons: prev.hackathons.map((h) =>
                    h.id === id
                      ? action === 'bookmark'
                        ? { ...h, bookmarked: !h.bookmarked }
                        : { ...h, applied: !h.applied }
                      : h
                  ),
                }));
              }}
              onRefresh={vi.fn().mockResolvedValue({ source: 'sample' })}
            />
          </div>
          <div data-testid="dashboard-panel">
            <DashboardView
              workspace={ws}
              onNavigate={vi.fn()}
              onAddTask={vi.fn().mockResolvedValue(undefined)}
              onToggleTask={vi.fn().mockResolvedValue(undefined)}
              onDeleteTask={vi.fn().mockResolvedValue(undefined)}
              onHackathonBookmark={vi.fn().mockResolvedValue(undefined)}
              onInternshipBookmark={vi.fn().mockResolvedValue(undefined)}
            />
          </div>
        </div>
      );
    }

    render(<HackDashboardHarness />);

    const hackPanel = within(screen.getByTestId('hackathons-panel'));
    const dashPanel = within(screen.getByTestId('dashboard-panel'));

    // Filter by Online mode
    await user.click(hackPanel.getByRole('button', { name: /^online$/i }));
    expect(hackPanel.getByText(/global civic & climate data sprint/i)).toBeInTheDocument();
    expect(hackPanel.queryByText(/campus applied ml buildathon/i)).not.toBeInTheDocument();

    // Bookmark the Online hackathon
    const bookmarkBtn = hackPanel.getByRole('button', {
      name: /^bookmark global civic & climate data sprint$/i,
    });
    await user.click(bookmarkBtn);
    expect(hackPanel.getByText(/deadline synced to dashboard smart notifications/i)).toBeInTheDocument();
    expect(dashPanel.getAllByText(/global civic & climate data sprint/i).length).toBeGreaterThanOrEqual(2);

    // Switch back to All mode and filter by Offline + AI/ML domain
    const modeGroup = within(hackPanel.getByRole('group', { name: /filter hackathons by mode/i }));
    await user.click(modeGroup.getByRole('button', { name: /^all$/i }));
    await user.click(modeGroup.getByRole('button', { name: /^offline$/i }));
    await user.click(hackPanel.getByRole('button', { name: /^ai\/ml$/i }));
    expect(hackPanel.getByText(/campus applied ml buildathon/i)).toBeInTheDocument();
  });

  it('filters Internships by Remote/On-site and domain, and tracks applications', async () => {
    const user = userEvent.setup();
    const initial = createTestWorkspace();

    function InternHarness() {
      const [ws, setWs] = useState<StudentWorkspace>(initial);
      return (
        <InternshipsView
          workspace={ws}
          onAction={async (id, action) => {
            setWs((prev) => ({
              ...prev,
              internships: prev.internships.map((i) =>
                i.id === id
                  ? action === 'apply'
                    ? { ...i, applied: !i.applied }
                    : { ...i, bookmarked: !i.bookmarked }
                  : i
              ),
            }));
          }}
          onRefresh={vi.fn().mockResolvedValue({ warning: 'Sample feed refreshed' })}
        />
      );
    }

    render(<InternHarness />);

    // Labeled sample notice visible
    expect(screen.getByText(/sample \/ demo internship feed/i)).toBeInTheDocument();

    // Filter Remote
    await user.click(screen.getByRole('button', { name: /^remote$/i }));
    expect(screen.getByText(/verve cloud systems/i)).toBeInTheDocument();
    expect(screen.queryByText(/northstar analytics/i)).not.toBeInTheDocument();

    // Mark Applied
    await user.click(screen.getByRole('button', { name: /mark applied/i }));
    expect(screen.getByText(/tracked application for "full-stack product engineering intern"/i)).toBeInTheDocument();

    // Filter Offline / On-site + Backend domain
    await user.click(screen.getByRole('button', { name: /offline \/ on-site/i }));
    await user.click(screen.getByRole('button', { name: /^backend$/i }));
    expect(screen.getByText(/northstar analytics/i)).toBeInTheDocument();
  });

  it('supports Resume Builder, .txt file upload + ATS Analyzer, and Mock Interview feedback', async () => {
    const user = userEvent.setup();
    const ws = createTestWorkspace();

    const onBuildResume = vi.fn().mockResolvedValue({
      resume: {
        targetRole: 'Full-Stack AI Engineer',
        headline: 'Ananya Sharma — Full-Stack AI Engineer',
        summary: 'CS student shipping TypeScript and React systems.',
        educationLine: 'B.S. CS — Pacific Tech University',
        skillsGroups: [{ label: 'Core', items: ['TypeScript', 'React'] }],
        projects: [{ title: 'Deadline Radar', techStack: ['TypeScript'], bullets: ['Built skill matcher'] }],
        courseworkAndMilestones: ['Algorithms'],
        plainTextResume: 'ANANYA SHARMA\nBuilt TypeScript and React systems for 200 students.',
        generatedAt: 'Today',
      },
    });
    const onReviewResume = vi.fn().mockResolvedValue({
      review: {
        atsScore: 81,
        missingKeywords: ['Docker', 'CI/CD'],
        summaryFeedback: 'Strong project impact.',
        strengths: ['Quantified results'],
        improvements: ['Add Docker keyword'],
        rewrittenBullets: [{ original: 'Built portal', improved: 'Built React portal cutting latency 35%' }],
      },
    });
    const onGenerateQuestions = vi.fn().mockResolvedValue({
      pack: {
        role: 'Full-Stack AI Engineer',
        questions: [
          {
            id: 'q1',
            type: 'Technical',
            question: 'How do you validate API boundaries?',
            hint: 'Mention schema checks and status codes.',
          },
        ],
      },
    });
    const onEvaluateAnswer = vi.fn().mockResolvedValue({
      feedback: {
        score: 86,
        strengths: ['Clear schema validation'],
        gaps: ['Add rate limit mention'],
        sampleStrongAnswer: 'Validate payloads at the Express edge with strict typing.',
        followUpQuestion: 'How do you test invalid payloads?',
      },
    });

    render(
      <ResumeInterviewView
        workspace={ws}
        onBuildResume={onBuildResume}
        onReviewResume={onReviewResume}
        onGenerateQuestions={onGenerateQuestions}
        onEvaluateAnswer={onEvaluateAnswer}
      />
    );

    // 1. Build Tailored ATS Resume
    await user.click(screen.getByRole('button', { name: /generate tailored ats resume/i }));
    await waitFor(() => {
      expect(screen.getByText('Ananya Sharma — Full-Stack AI Engineer')).toBeInTheDocument();
    });

    // 2. Switch to ATS Resume Analyzer tab and upload a .txt file
    await user.click(screen.getByRole('tab', { name: /ats resume analyzer/i }));
    const fileInput = screen.getByLabelText(/upload resume file/i) as HTMLInputElement;
    const resumeFile = new File(
      ['Ananya Sharma — Built TypeScript, React, Express APIs with automated Vitest suites for 200+ students.'],
      'resume.txt',
      { type: 'text/plain' }
    );
    await user.upload(fileInput, resumeFile);

    await waitFor(() => {
      expect(screen.getByText(/loaded: resume\.txt/i)).toBeInTheDocument();
    });

    await user.click(screen.getByRole('button', { name: /analyze ats score & missing keywords/i }));
    await waitFor(() => {
      expect(screen.getByText('81 / 100')).toBeInTheDocument();
    });
    expect(screen.getByText('+ Docker')).toBeInTheDocument();

    // 3. Mock Interview Simulator tab
    await user.click(screen.getByRole('tab', { name: /mock interview simulator/i }));
    await user.click(screen.getByRole('button', { name: /generate question pack/i }));
    await waitFor(() => {
      expect(screen.getAllByText('How do you validate API boundaries?').length).toBeGreaterThanOrEqual(1);
    });

    // Validation when answer < 20 chars
    await user.click(screen.getByRole('button', { name: /evaluate my answer/i }));
    expect(screen.getByRole('alert')).toHaveTextContent(/at least 20 characters/i);

    await user.type(
      screen.getByLabelText(/your answer/i),
      'I validate request bodies on Express routes, return 400 errors on invalid schemas, and write Supertest cases.'
    );
    await user.click(screen.getByRole('button', { name: /evaluate my answer/i }));

    await waitFor(() => {
      expect(screen.getByText('86 / 100')).toBeInTheDocument();
    });
    expect(screen.getByText(/interview sharp badge unlocked/i)).toBeInTheDocument();
  });

  it('sends contextual messages in AI Career Assistant, navigates via Next Best Actions, and resets session', async () => {
    const user = userEvent.setup();
    const initial = createTestWorkspace();
    const onNavigate = vi.fn();

    function AssistantHarness() {
      const [ws, setWs] = useState<StudentWorkspace>(initial);
      return (
        <AssistantView
          workspace={ws}
          onSendMessage={async (message) => {
            setWs((prev) => ({
              ...prev,
              chatHistory: [
                ...prev.chatHistory,
                { id: 'u1', role: 'user', content: message, timestamp: 'Now' },
                {
                  id: 'a1',
                  role: 'assistant',
                  content: 'Focus on completing ms-3 tests and starting Distributed Study Hub.',
                  timestamp: 'Now',
                  nextBestActions: [
                    {
                      title: 'Open Projects',
                      reason: 'Build portfolio proof',
                      targetRoute: 'projects',
                      actionLabel: 'Go to Projects',
                    },
                  ],
                },
              ],
            }));
            return {};
          }}
          onResetChat={async () => {
            setWs((prev) => ({
              ...prev,
              chatHistory: [
                { id: 'reset-1', role: 'assistant', content: 'Started a fresh mentoring session.', timestamp: 'Now' },
              ],
            }));
          }}
          onNavigate={onNavigate}
        />
      );
    }

    render(<AssistantHarness />);

    const input = screen.getByLabelText(/ask your ai career mentor/i);
    await user.type(input, 'What should I prioritize next?');
    await user.click(screen.getByRole('button', { name: /^send$/i }));

    await waitFor(() => {
      expect(screen.getByText(/focus on completing ms-3 tests/i)).toBeInTheDocument();
    });

    await user.click(screen.getByRole('button', { name: /go to projects/i }));
    expect(onNavigate).toHaveBeenCalledWith('projects');

    await user.click(screen.getByRole('button', { name: /new session/i }));
    await waitFor(() => {
      expect(screen.getByText(/started a fresh mentoring session/i)).toBeInTheDocument();
    });
  });
});
