// @vitest-environment node
import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';
import fs from 'fs';
import os from 'os';
import path from 'path';
import request from 'supertest';

const { tempDir, generateContentMock } = await vi.hoisted(async () => {
  const fsMod = await import('node:fs');
  const osMod = await import('node:os');
  const pathMod = await import('node:path');
  const dir = fsMod.mkdtempSync(pathMod.join(osMod.tmpdir(), 'career-os-api-test-'));
  process.env.CAREER_OS_DATA_DIR = dir;
  process.env.SESSION_SECRET = 'vitest-career-os-secret-key';
  process.env.GEMINI_API_KEY = 'vitest-mock-gemini-key';
  return {
    tempDir: dir,
    generateContentMock: vi.fn(),
  };
});

vi.mock('@google/genai', () => ({
  Type: {
    OBJECT: 'OBJECT',
    ARRAY: 'ARRAY',
    STRING: 'STRING',
    INTEGER: 'INTEGER',
    BOOLEAN: 'BOOLEAN',
  },
  GoogleGenAI: class MockGoogleGenAI {
    models = {
      generateContent: generateContentMock,
    };
  },
}));

import { createApiApp } from '../../server.ts';
import { resetAllRateLimiters } from '../rateLimit.ts';

const app = createApiApp();

async function getDemoSession(): Promise<{ token: string; readinessScore: number }> {
  const res = await request(app).post('/api/auth/demo').send({});
  expect(res.status).toBe(200);
  return {
    token: res.body.token as string,
    readinessScore: res.body.workspace.profile.readinessScore as number,
  };
}

describe('CAREER OS Backend API & AI Routes', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    generateContentMock.mockReset();
    resetAllRateLimiters();
  });

  afterAll(() => {
    fs.rmSync(tempDir, { recursive: true, force: true });
  });

  it('returns health check metadata', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body.ok).toBe(true);
    expect(res.body.geminiConfigured).toBe(true);
  });

  describe('Authentication & Route Protection', () => {
    it('rejects unauthenticated or malformed Bearer requests with 401', async () => {
      const noHeader = await request(app).get('/api/workspace');
      expect(noHeader.status).toBe(401);

      const badToken = await request(app)
        .get('/api/workspace')
        .set('Authorization', 'Bearer invalid.token.value');
      expect(badToken.status).toBe(401);
    });

    it('validates registration inputs and blocks duplicate emails', async () => {
      const shortName = await request(app).post('/api/auth/register').send({
        name: 'A',
        email: 'valid@example.edu',
        password: 'password123',
      });
      expect(shortName.status).toBe(400);

      const badEmail = await request(app).post('/api/auth/register').send({
        name: 'Alex Rivera',
        email: 'not-an-email',
        password: 'password123',
      });
      expect(badEmail.status).toBe(400);

      const shortPwd = await request(app).post('/api/auth/register').send({
        name: 'Alex Rivera',
        email: 'alex@example.edu',
        password: 'short',
      });
      expect(shortPwd.status).toBe(400);

      const created = await request(app).post('/api/auth/register').send({
        name: 'Alex Rivera',
        email: 'alex@example.edu',
        password: 'securepassword1',
        university: 'Metro Tech',
        major: 'B.S. Computer Science',
        graduationYear: '2028',
        careerGoal: 'Full-Stack AI Engineer',
      });
      expect(created.status).toBe(201);
      expect(created.body.token).toBeTruthy();
      expect(created.body.workspace.profile.name).toBe('Alex Rivera');

      const duplicate = await request(app).post('/api/auth/register').send({
        name: 'Alex Duplicate',
        email: 'ALEX@example.edu',
        password: 'securepassword1',
      });
      expect(duplicate.status).toBe(409);

      const loginOk = await request(app).post('/api/auth/login').send({
        email: 'alex@example.edu',
        password: 'securepassword1',
      });
      expect(loginOk.status).toBe(200);
      expect(loginOk.body.token).toBeTruthy();

      const loginBad = await request(app).post('/api/auth/login').send({
        email: 'alex@example.edu',
        password: 'wrong-password',
      });
      expect(loginBad.status).toBe(401);

      const wsRes = await request(app)
        .get('/api/workspace')
        .set('Authorization', `Bearer ${loginOk.body.token}`);
      expect(wsRes.status).toBe(200);
      expect(wsRes.body.workspace.profile.email).toBe('alex@example.edu');
    });

    it('rejects oversized JSON payloads over 1MB with 413', async () => {
      const { token } = await getDemoSession();
      const hugeBody = JSON.stringify({
        targetRole: 'Software Engineer',
        resumeText: 'A'.repeat(1_150_000),
      });
      const res = await request(app)
        .post('/api/ai/resume-review')
        .set('Authorization', `Bearer ${token}`)
        .set('Content-Type', 'application/json')
        .send(hugeBody);
      expect(res.status).toBe(413);
    });
  });

  describe('Workspace State, Tasks, Roadmap, Projects & Opportunities', () => {
    it('supports task CRUD and roadmap milestone toggles updating learningProgress and readinessScore', async () => {
      const { token } = await getDemoSession();

      const invalidTask = await request(app)
        .post('/api/tasks')
        .set('Authorization', `Bearer ${token}`)
        .send({ title: 'X' });
      expect(invalidTask.status).toBe(400);

      const added = await request(app)
        .post('/api/tasks')
        .set('Authorization', `Bearer ${token}`)
        .send({ title: 'Build unit tests for Express API', category: 'Roadmap', estimatedMinutes: 40 });
      expect(added.status).toBe(201);
      const newTaskId = added.body.workspace.tasks[0].id as string;

      const toggledTask = await request(app)
        .patch(`/api/tasks/${newTaskId}/toggle`)
        .set('Authorization', `Bearer ${token}`);
      expect(toggledTask.status).toBe(200);
      expect(toggledTask.body.workspace.tasks[0].completed).toBe(true);

      const beforeToggleProgress = toggledTask.body.workspace.profile.learningProgress as number;
      const msToggled = await request(app)
        .patch('/api/roadmap/milestone/ms-3/toggle')
        .set('Authorization', `Bearer ${token}`);
      expect(msToggled.status).toBe(200);
      expect(msToggled.body.workspace.profile.learningProgress).toBeGreaterThan(beforeToggleProgress);

      const deletedTask = await request(app)
        .delete(`/api/tasks/${newTaskId}`)
        .set('Authorization', `Bearer ${token}`);
      expect(deletedTask.status).toBe(200);
      expect(deletedTask.body.workspace.tasks.some((t: { id: string }) => t.id === newTaskId)).toBe(false);
    });

    it('updates project status & saved state, validates invalid statuses, and updates readiness & badges', async () => {
      const reg = await request(app).post('/api/auth/register').send({
        name: 'Priya Nair',
        email: 'priya@example.edu',
        password: 'password123',
      });
      const token = reg.body.token as string;

      const badStatus = await request(app)
        .patch('/api/projects/proj-2/status')
        .set('Authorization', `Bearer ${token}`)
        .send({ status: 'archived' });
      expect(badStatus.status).toBe(400);

      const saveRes = await request(app)
        .patch('/api/projects/proj-2/toggle-save')
        .set('Authorization', `Bearer ${token}`);
      expect(saveRes.status).toBe(200);
      expect(saveRes.body.workspace.projects.find((p: { id: string }) => p.id === 'proj-2').saved).toBe(true);

      const beforeScore = saveRes.body.workspace.profile.readinessScore as number;
      const completeRes = await request(app)
        .patch('/api/projects/proj-2/status')
        .set('Authorization', `Bearer ${token}`)
        .send({ status: 'completed' });
      expect(completeRes.status).toBe(200);
      expect(completeRes.body.workspace.profile.readinessScore).toBeGreaterThan(beforeScore);
      expect(
        completeRes.body.workspace.achievements.find((a: { id: string }) => a.id === 'ach-6').earned
      ).toBe(true);
      expect(completeRes.body.workspace.activities[0].title).toBe('Completed Portfolio Project');
    });

    it('supports hackathon and internship bookmark/apply actions and refresh endpoints', async () => {
      const { token } = await getDemoSession();

      const badHackAction = await request(app)
        .patch('/api/hackathons/hack-2/action')
        .set('Authorization', `Bearer ${token}`)
        .send({ action: 'delete' });
      expect(badHackAction.status).toBe(400);

      const bookHack = await request(app)
        .patch('/api/hackathons/hack-2/action')
        .set('Authorization', `Bearer ${token}`)
        .send({ action: 'bookmark' });
      expect(bookHack.status).toBe(200);
      expect(bookHack.body.workspace.hackathons.find((h: { id: string }) => h.id === 'hack-2').bookmarked).toBe(true);

      const applyIntern = await request(app)
        .patch('/api/internships/intern-2/action')
        .set('Authorization', `Bearer ${token}`)
        .send({ action: 'apply' });
      expect(applyIntern.status).toBe(200);
      expect(applyIntern.body.workspace.internships.find((i: { id: string }) => i.id === 'intern-2').applied).toBe(true);
      expect(applyIntern.body.workspace.achievements.find((a: { id: string }) => a.id === 'ach-4').earned).toBe(true);

      // Mock live Devpost feed success
      vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            hackathons: [
              {
                id: 991,
                title: 'Live AI Campus Hackathon',
                organization_name: 'Devpost Live',
                displayed_location: { location: 'Online' },
                submission_period_dates: 'Feb 1–3, 2027',
                url: 'https://devpost.com/live-ai-campus',
                themes: [{ name: 'AI' }],
                prize_amount: '$20,000',
              },
            ],
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        )
      );
      const liveHackRes = await request(app)
        .post('/api/hackathons/refresh')
        .set('Authorization', `Bearer ${token}`);
      expect(liveHackRes.status).toBe(200);
      expect(liveHackRes.body.source).toBe('live');
      expect(liveHackRes.body.workspace.hackathons[0].title).toBe('Live AI Campus Hackathon');

      // Mock live feed error -> labeled sample fallback
      vi.spyOn(globalThis, 'fetch').mockRejectedValueOnce(new Error('Network offline'));
      const fallbackHackRes = await request(app)
        .post('/api/hackathons/refresh')
        .set('Authorization', `Bearer ${token}`);
      expect(fallbackHackRes.status).toBe(200);
      expect(fallbackHackRes.body.source).toBe('sample');
      expect(fallbackHackRes.body.warning).toContain('sample');

      const internRefreshRes = await request(app)
        .post('/api/internships/refresh')
        .set('Authorization', `Bearer ${token}`);
      expect(internRefreshRes.status).toBe(200);
      expect(internRefreshRes.body.warning).toContain('sample internships');
    });
  });

  describe('Server-Side Gemini AI Endpoints & Sample Fallbacks', () => {
    it('runs Career Assessment with mocked Gemini response and falls back cleanly on error', async () => {
      const { token } = await getDemoSession();

      const invalidAssessment = await request(app)
        .post('/api/ai/assessment')
        .set('Authorization', `Bearer ${token}`)
        .send({ interests: [] });
      expect(invalidAssessment.status).toBe(400);

      generateContentMock.mockResolvedValueOnce({
        text: JSON.stringify({
          identifiedInterests: ['Applied AI', 'Backend Engineering'],
          identifiedCoreSkills: ['TypeScript', 'React', 'PostgreSQL', 'Express'],
          recommendedRoles: [
            {
              role: 'Machine Learning Systems Engineer',
              fitScore: 93,
              rationale: 'Strong engineering baseline plus AI interest.',
              salaryBand: '$130k–$165k',
              keySkills: ['Python', 'TypeScript', 'Docker', 'Model Serving'],
              demandOutlook: 'High Growth · +26% YoY',
              timeToJobReady: '7 weeks',
              learningDifficulty: 'Moderate',
            },
          ],
          strengths: ['Rapid shipping', 'API modeling', 'Debugging'],
          focusAreas: ['Distributed caching', 'Container orchestration', 'CI testing'],
          readinessScore: 78,
          summary: 'High-potential engineering profile.',
        }),
      });

      const payload = {
        interests: ['Applied AI', 'Backend Systems'],
        strengths: ['Rapid shipping'],
        weaknesses: ['Docker deployment'],
        educationLevel: 'B.S. Undergraduate',
        branch: 'Computer Science',
        careerGoals: 'Machine Learning Systems Engineer',
        preferredWorkStyle: 'Product team',
        currentSkills: ['TypeScript', 'Python'],
      };

      const liveRes = await request(app)
        .post('/api/ai/assessment')
        .set('Authorization', `Bearer ${token}`)
        .send(payload);
      expect(liveRes.status).toBe(200);
      expect(liveRes.body.result.isSampleFallback).toBe(false);
      expect(liveRes.body.result.recommendedRoles[0].role).toBe('Machine Learning Systems Engineer');

      generateContentMock.mockRejectedValueOnce(new Error('Gemini upstream timeout'));
      const fallbackRes = await request(app)
        .post('/api/ai/assessment')
        .set('Authorization', `Bearer ${token}`)
        .send(payload);
      expect(fallbackRes.status).toBe(200);
      expect(fallbackRes.body.result.isSampleFallback).toBe(true);
      expect(fallbackRes.body.warning).toContain('sample career results');
    });

    it('selects career goal, generates roadmap, analyzes skill gaps, and recommends projects (live + fallback)', async () => {
      const { token } = await getDemoSession();

      generateContentMock.mockResolvedValueOnce({
        text: JSON.stringify([
          {
            id: 'p1',
            phaseNumber: 1,
            level: 'Beginner',
            title: 'ML Foundations',
            duration: 'Weeks 1–3',
            focusSummary: 'Python & SQL basics',
            recommendedLanguages: ['Python', 'SQL'],
            technicalSkills: ['NumPy', 'FastAPI'],
            milestones: [
              {
                id: 'm1',
                title: 'Build FastAPI service',
                resource: 'FastAPI Docs',
                freeResourceUrl: 'https://fastapi.tiangolo.com/',
                estimatedHours: 6,
              },
            ],
          },
        ]),
      });

      const goalRes = await request(app)
        .post('/api/career-goal/select')
        .set('Authorization', `Bearer ${token}`)
        .send({ careerGoal: 'ML Platform Engineer', generateRoadmap: true, weeklyHours: 12 });
      expect(goalRes.status).toBe(200);
      expect(goalRes.body.workspace.profile.careerGoal).toBe('ML Platform Engineer');
      expect(goalRes.body.workspace.roadmap[0].title).toBe('ML Foundations');

      // Fallback roadmap
      generateContentMock.mockRejectedValueOnce(new Error('Quota exceeded'));
      const rmFallback = await request(app)
        .post('/api/ai/roadmap')
        .set('Authorization', `Bearer ${token}`)
        .send({ careerGoal: 'Backend Engineer', weeklyHours: 8, timeframeWeeks: 6 });
      expect(rmFallback.status).toBe(200);
      expect(rmFallback.body.warning).toContain('sample roadmap');
      expect(rmFallback.body.workspace.roadmap.length).toBe(3);

      // Skill gaps live + fallback
      generateContentMock.mockResolvedValueOnce({
        text: JSON.stringify([
          {
            skill: 'Kubernetes',
            category: 'Infra',
            currentLevel: 20,
            targetLevel: 75,
            priority: 'High',
            missing: true,
            learningOrder: 1,
            estimatedWeeks: 3,
            actionTip: 'Deploy a 2-service manifest locally with kind.',
          },
        ]),
      });
      const sgLive = await request(app)
        .post('/api/ai/skill-gap')
        .set('Authorization', `Bearer ${token}`)
        .send({ targetRole: 'Backend Engineer' });
      expect(sgLive.status).toBe(200);
      expect(sgLive.body.workspace.skillGaps[0].skill).toBe('Kubernetes');

      generateContentMock.mockRejectedValueOnce(new Error('Unavailable'));
      const sgFallback = await request(app)
        .post('/api/ai/skill-gap')
        .set('Authorization', `Bearer ${token}`)
        .send({ targetRole: 'Backend Engineer' });
      expect(sgFallback.status).toBe(200);
      expect(sgFallback.body.warning).toContain('sample skill gap');

      // Projects fallback
      generateContentMock.mockRejectedValueOnce(new Error('Unavailable'));
      const projFallback = await request(app)
        .post('/api/ai/projects')
        .set('Authorization', `Bearer ${token}`)
        .send({ careerGoal: 'Backend Engineer', focusTopic: 'Distributed Caching' });
      expect(projFallback.status).toBe(200);
      expect(projFallback.body.warning).toContain('sample project');
      expect(projFallback.body.workspace.projects.some((p: { difficulty: string }) => p.difficulty === 'Beginner')).toBe(true);
    });

    it('handles Resume Builder/Review, Mock Interview evaluation (badge at 80+), and Career Assistant chat', async () => {
      const { token } = await getDemoSession();

      // Resume review rejects short text
      const shortReview = await request(app)
        .post('/api/ai/resume-review')
        .set('Authorization', `Bearer ${token}`)
        .send({ targetRole: 'Full-Stack Engineer', resumeText: 'Too short' });
      expect(shortReview.status).toBe(400);

      // Resume builder live
      generateContentMock.mockResolvedValueOnce({
        text: JSON.stringify({
          headline: 'Ananya Sharma — Full-Stack AI Engineer',
          summary: 'B.S. CS student shipping React and Node.js systems.',
          educationLine: 'B.S. CS — Pacific Tech University',
          skillsGroups: [{ label: 'Languages', items: ['TypeScript', 'Python'] }],
          projects: [{ title: 'Code Rubric Engine', techStack: ['React', 'Express'], bullets: ['Cut latency by 40%'] }],
          courseworkAndMilestones: ['Algorithms', 'Databases'],
          plainTextResume: 'ANANYA SHARMA\nSUMMARY\nB.S. CS student shipping React and Node.js systems.',
        }),
      });
      const buildRes = await request(app)
        .post('/api/ai/resume-build')
        .set('Authorization', `Bearer ${token}`)
        .send({ targetRole: 'Full-Stack AI Engineer' });
      expect(buildRes.status).toBe(200);
      expect(buildRes.body.resume.isSampleFallback).toBe(false);

      // Resume review fallback
      generateContentMock.mockRejectedValueOnce(new Error('Service down'));
      const reviewRes = await request(app)
        .post('/api/ai/resume-review')
        .set('Authorization', `Bearer ${token}`)
        .send({
          targetRole: 'Full-Stack AI Engineer',
          resumeText:
            'Ananya Sharma — Built a full-stack React and Express workflow portal serving 180+ students with SQL optimization.',
        });
      expect(reviewRes.status).toBe(200);
      expect(reviewRes.body.review.isSampleFallback).toBe(true);
      expect(reviewRes.body.review.missingKeywords.length).toBeGreaterThan(0);

      // Interview questions fallback + evaluate live >= 80 unlocks ach-5
      generateContentMock.mockRejectedValueOnce(new Error('Service down'));
      const qRes = await request(app)
        .post('/api/ai/interview-questions')
        .set('Authorization', `Bearer ${token}`)
        .send({ targetRole: 'Full-Stack AI Engineer', focusArea: 'APIs' });
      expect(qRes.status).toBe(200);
      expect(qRes.body.pack.questions.length).toBe(4);

      const shortAnswer = await request(app)
        .post('/api/ai/interview-evaluate')
        .set('Authorization', `Bearer ${token}`)
        .send({ question: 'Why caching?', answer: 'Fast', targetRole: 'Full-Stack AI Engineer' });
      expect(shortAnswer.status).toBe(400);

      generateContentMock.mockResolvedValueOnce({
        text: JSON.stringify({
          score: 88,
          strengths: ['Clear STAR context', 'Quantified latency drop'],
          gaps: ['Mention cache invalidation TTL'],
          sampleStrongAnswer: 'We profiled N+1 queries and added Redis TTL caching.',
          followUpQuestion: 'How do you handle cache stampedes?',
        }),
      });
      const evalRes = await request(app)
        .post('/api/ai/interview-evaluate')
        .set('Authorization', `Bearer ${token}`)
        .send({
          question: 'Tell me about debugging latency.',
          answer: 'In our campus project I profiled slow SQL joins and added composite indexes to cut p95 latency by 60%.',
          targetRole: 'Full-Stack AI Engineer',
        });
      expect(evalRes.status).toBe(200);
      expect(evalRes.body.feedback.score).toBe(88);
      expect(evalRes.body.workspace.achievements.find((a: { id: string }) => a.id === 'ach-5').earned).toBe(true);

      // Assistant chat live + reset
      generateContentMock.mockResolvedValueOnce({
        text: JSON.stringify({
          reply: 'Prioritize closing System Design & Caching and finishing your PR Rubric project.',
          nextBestActions: [
            {
              title: 'Close System Design gap',
              reason: 'Highest readiness leverage',
              targetRoute: 'skill-gap',
              actionLabel: 'Open Skill Gap Analyzer',
            },
          ],
        }),
      });
      const chatRes = await request(app)
        .post('/api/ai/assistant')
        .set('Authorization', `Bearer ${token}`)
        .send({ message: 'What should I work on tonight?' });
      expect(chatRes.status).toBe(200);
      expect(chatRes.body.reply).toContain('System Design');
      expect(chatRes.body.nextBestActions[0].targetRoute).toBe('skill-gap');

      const resetRes = await request(app)
        .delete('/api/ai/assistant')
        .set('Authorization', `Bearer ${token}`);
      expect(resetRes.status).toBe(200);
      expect(resetRes.body.workspace.chatHistory.length).toBe(1);

      // Verify profile update & sample fallbacks when Gemini rejects
      const profRes = await request(app)
        .put('/api/profile')
        .set('Authorization', `Bearer ${token}`)
        .send({
          name: 'Ananya S.',
          careerGoal: 'Full-Stack AI Engineer',
          skills: [
            { name: 'TypeScript', level: 88, category: 'Languages' },
            { name: 'Docker', level: 65, category: 'Infra' },
          ],
          interests: ['Applied AI', 'Testing'],
        });
      expect(profRes.status).toBe(200);
      expect(profRes.body.workspace.profile.name).toBe('Ananya S.');

      generateContentMock.mockRejectedValueOnce(new Error('Gemini offline'));
      const buildFallback = await request(app)
        .post('/api/ai/resume-build')
        .set('Authorization', `Bearer ${token}`)
        .send({ targetRole: 'Full-Stack AI Engineer' });
      expect(buildFallback.status).toBe(200);
      expect(buildFallback.body.resume.isSampleFallback).toBe(true);

      generateContentMock.mockRejectedValueOnce(new Error('Gemini offline'));
      const evalFallback = await request(app)
        .post('/api/ai/interview-evaluate')
        .set('Authorization', `Bearer ${token}`)
        .send({
          question: 'Explain caching.',
          answer: 'We added Redis read-through caching with a 60s TTL and lowered p95 latency by 45% across 5k requests.',
          targetRole: 'Full-Stack AI Engineer',
        });
      expect(evalFallback.status).toBe(200);
      expect(evalFallback.body.warning).toContain('sample interview feedback');

      generateContentMock.mockRejectedValueOnce(new Error('Gemini offline'));
      const chatFallback = await request(app)
        .post('/api/ai/assistant')
        .set('Authorization', `Bearer ${token}`)
        .send({ message: 'What next?' });
      expect(chatFallback.status).toBe(200);
      expect(chatFallback.body.warning).toContain('sample context-aware response');
      expect(chatFallback.body.nextBestActions.length).toBeGreaterThan(0);
    });
  });

  describe('Security Validation, Ownership, Sanitization & Rate Limiting', () => {
    it('strips HTML tags from user inputs and enforces safe identifier and payload limits', async () => {
      const { token } = await getDemoSession();

      // Strips HTML tags from task titles
      const xssTask = await request(app)
        .post('/api/tasks')
        .set('Authorization', `Bearer ${token}`)
        .send({ title: '<script>alert(1)</script>Practice TypeScript generics', category: '<b>Learning</b>' });
      expect(xssTask.status).toBe(201);
      expect(xssTask.body.workspace.tasks[0].title).toBe('alert(1)Practice TypeScript generics');
      expect(xssTask.body.workspace.tasks[0].title).not.toContain('<script>');

      // Rejects invalid resource identifier format with 400
      const badParam = await request(app)
        .patch('/api/tasks/bad$id!/toggle')
        .set('Authorization', `Bearer ${token}`);
      expect(badParam.status).toBe(400);

      // Returns 404 when mutating nonexistent tasks, milestones, projects, hackathons, or internships
      expect(
        (await request(app).patch('/api/tasks/nonexistent-task/toggle').set('Authorization', `Bearer ${token}`)).status
      ).toBe(404);
      expect(
        (
          await request(app)
            .patch('/api/roadmap/milestone/nonexistent-ms/toggle')
            .set('Authorization', `Bearer ${token}`)
        ).status
      ).toBe(404);
      expect(
        (
          await request(app)
            .patch('/api/projects/nonexistent-proj/status')
            .set('Authorization', `Bearer ${token}`)
            .send({ status: 'completed' })
        ).status
      ).toBe(404);
      expect(
        (
          await request(app)
            .patch('/api/hackathons/nonexistent-hack/action')
            .set('Authorization', `Bearer ${token}`)
            .send({ action: 'bookmark' })
        ).status
      ).toBe(404);
      expect(
        (
          await request(app)
            .patch('/api/internships/nonexistent-intern/action')
            .set('Authorization', `Bearer ${token}`)
            .send({ action: 'apply' })
        ).status
      ).toBe(404);

      // Enforces 6,000-character limit on resume review text
      const tooLongResume = await request(app)
        .post('/api/ai/resume-review')
        .set('Authorization', `Bearer ${token}`)
        .send({ targetRole: 'Software Engineer', resumeText: 'A'.repeat(6005) });
      expect(tooLongResume.status).toBe(400);
      expect(tooLongResume.body.error).toContain('6,000-character');

      // Handles malformed JSON without leaking stack traces
      const malformedJson = await request(app)
        .post('/api/tasks')
        .set('Authorization', `Bearer ${token}`)
        .set('Content-Type', 'application/json')
        .send('{"title": broken-json');
      expect(malformedJson.status).toBe(400);
      expect(malformedJson.body.error).toBe('Malformed JSON request body.');
      expect(JSON.stringify(malformedJson.body)).not.toContain('SyntaxError');
    });

    it('sanitizes unsafe external URLs from hackathon feeds and enforces per-session rate limits', async () => {
      const { token } = await getDemoSession();

      vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            hackathons: [
              {
                id: 777,
                title: 'Unsafe URL Test Event',
                organization_name: 'Campus',
                displayed_location: { location: 'Online' },
                submission_period_dates: 'Mar 1–3, 2027',
                url: 'javascript:alert(1)',
                themes: [{ name: 'AI' }],
              },
            ],
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        )
      );
      const hackRes = await request(app)
        .post('/api/hackathons/refresh')
        .set('Authorization', `Bearer ${token}`);
      expect(hackRes.status).toBe(200);
      expect(hackRes.body.workspace.hackathons[0].registrationUrl).toBe('https://devpost.com/hackathons');

      // Exceed 30-request AI rate limit window -> 429 with Retry-After header
      generateContentMock.mockResolvedValue({
        text: JSON.stringify({
          reply: 'Keep shipping.',
          nextBestActions: [
            { title: 'Check Roadmap', reason: 'Stay consistent', targetRoute: 'roadmap', actionLabel: 'Open' },
          ],
        }),
      });
      for (let i = 0; i < 29; i += 1) {
        const okRes = await request(app)
          .post('/api/ai/assistant')
          .set('Authorization', `Bearer ${token}`)
          .send({ message: `Question ${i}` });
        expect(okRes.status).toBe(200);
      }
      const rateLimited = await request(app)
        .post('/api/ai/assistant')
        .set('Authorization', `Bearer ${token}`)
        .send({ message: 'One request too many' });
      expect(rateLimited.status).toBe(429);
      expect(rateLimited.headers['retry-after']).toBeDefined();
    });
  });
});
