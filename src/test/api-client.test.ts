import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError, api } from '../lib/api';
import { createTestWorkspace } from './fixtures';

describe('API Client (src/lib/api.ts)', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('sends Authorization Bearer headers and parses JSON responses for workspace & AI endpoints', async () => {
    const ws = createTestWorkspace();
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockImplementation(async () => {
      return new Response(JSON.stringify({ workspace: ws, result: ws.lastAssessment, warning: undefined }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    });

    await api.register({ name: 'Alex', email: 'alex@edu.org', password: 'password123' });
    await api.login({ email: 'alex@edu.org', password: 'password123' });
    await api.loginDemo();
    await api.updateProfile('tok-1', { careerGoal: 'Backend Engineer' });
    await api.addTask('tok-1', { title: 'Test', category: 'Roadmap', estimatedMinutes: 20, dueLabel: 'Today' });
    await api.toggleTask('tok-1', 'task-1');
    await api.deleteTask('tok-1', 'task-1');
    await api.toggleMilestone('tok-1', 'ms-1');
    await api.toggleProjectSave('tok-1', 'proj-1');
    await api.setProjectStatus('tok-1', 'proj-1', 'completed');
    await api.hackathonAction('tok-1', 'hack-1', 'bookmark');
    await api.refreshHackathons('tok-1');
    await api.internshipAction('tok-1', 'intern-1', 'apply');
    await api.refreshInternships('tok-1');
    await api.selectCareerGoal('tok-1', { careerGoal: 'Full-Stack AI Engineer' });
    await api.generateRoadmap('tok-1', { careerGoal: 'Full-Stack AI Engineer', weeklyHours: 10, timeframeWeeks: 9 });
    await api.analyzeSkillGaps('tok-1', { targetRole: 'Full-Stack AI Engineer', skills: [] });
    await api.generateProjects('tok-1', { careerGoal: 'Full-Stack AI Engineer', focusTopic: 'RAG' });
    await api.buildTailoredResume('tok-1', { targetRole: 'Full-Stack AI Engineer' });
    await api.reviewResume('tok-1', { targetRole: 'Full-Stack AI Engineer', resumeText: 'A'.repeat(60) });
    await api.generateInterviewQuestions('tok-1', { targetRole: 'Full-Stack AI Engineer', focusArea: 'APIs' });
    await api.evaluateInterviewAnswer('tok-1', {
      question: 'Q?',
      answer: 'A'.repeat(30),
      targetRole: 'Full-Stack AI Engineer',
    });
    await api.askAssistant('tok-1', 'Help me prioritize');
    await api.resetAssistant('tok-1');

    expect(fetchSpy).toHaveBeenCalledTimes(24);
    const [, authedInit] = fetchSpy.mock.calls[3];
    expect((authedInit?.headers as Record<string, string>).Authorization).toBe('Bearer tok-1');
  });

  it('throws ApiError with HTTP status when backend returns an error payload', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(JSON.stringify({ error: 'Invalid credentials' }), {
        status: 401,
        headers: { 'Content-Type': 'application/json' },
      })
    );

    await expect(api.login({ email: 'bad@edu.org', password: 'wrongpassword' })).rejects.toMatchObject({
      name: 'Error',
      message: 'Invalid credentials',
      status: 401,
    } satisfies Partial<ApiError>);
  });

  it('deduplicates concurrent identical in-flight API requests and cleans up after completion', async () => {
    const ws = createTestWorkspace();
    let resolveFetch!: (res: Response) => void;
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockImplementation(
      () =>
        new Promise<Response>((resolve) => {
          resolveFetch = resolve;
        })
    );

    const p1 = api.toggleTask('tok-dedup', 'task-1');
    const p2 = api.toggleTask('tok-dedup', 'task-1');
    expect(fetchSpy).toHaveBeenCalledTimes(1);

    resolveFetch(
      new Response(JSON.stringify({ workspace: ws }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    );

    const [r1, r2] = await Promise.all([p1, p2]);
    expect(r1.workspace.profile.name).toBe(ws.profile.name);
    expect(r2.workspace.profile.name).toBe(ws.profile.name);

    // Subsequent request executes fresh once in-flight entry clears
    fetchSpy.mockResolvedValueOnce(
      new Response(JSON.stringify({ workspace: ws }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    );
    await api.toggleTask('tok-dedup', 'task-1');
    expect(fetchSpy).toHaveBeenCalledTimes(2);
  });
});
