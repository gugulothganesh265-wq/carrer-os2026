import express, { type NextFunction, type Request, type Response } from 'express';
import crypto from 'crypto';
import type { HackathonItem } from '../src/types.ts';
import {
  buildSeedHackathons,
  buildSeedInternships,
  computeInternshipMatchScores,
  createSessionToken,
  db,
  verifyPassword,
  verifySessionToken,
} from './db.ts';
import {
  analyzeSkillGaps,
  askCareerAssistant,
  buildSampleAssessmentFallback,
  buildSampleAssistantFallback,
  buildSampleInterviewFeedbackFallback,
  buildSampleInterviewPackFallback,
  buildSampleProjectsFallback,
  buildSampleResumeFallback,
  buildSampleResumeReviewFallback,
  buildSampleRoadmapFallback,
  buildSampleSkillGapFallback,
  evaluateInterviewAnswer,
  generateInterviewQuestions,
  generateLearningRoadmap,
  generateProjectIdeas,
  generateTailoredResume,
  reviewResumeText,
  runCareerAssessment,
} from './gemini.ts';
import { createRateLimiter } from './rateLimit.ts';
import {
  addTaskSchema,
  assessmentSchema,
  assistantMessageSchema,
  generateProjectsSchema,
  generateRoadmapSchema,
  interviewEvaluateSchema,
  interviewQuestionsSchema,
  loginSchema,
  opportunityActionSchema,
  parseBody,
  parseSafeParam,
  profileUpdateSchema,
  projectStatusSchema,
  registerSchema,
  resumeBuildSchema,
  resumeReviewSchema,
  sanitizeHttpUrl,
  sanitizePlainText,
  selectCareerGoalSchema,
  skillGapSchema,
} from './validation.ts';

interface AuthedRequest extends Request {
  userId?: string;
}

const authLimiter = createRateLimiter({
  windowMs: 60_000,
  maxRequests: 30,
  message: 'Too many authentication attempts. Please wait a minute and try again.',
  keyFn: (req) => `auth:${req.ip || 'unknown'}`,
});

const aiLimiter = createRateLimiter({
  windowMs: 60_000,
  maxRequests: 30,
  message: 'AI rate limit reached. Please wait a minute before sending more AI requests.',
  keyFn: (req) => {
    const authed = req as AuthedRequest;
    return `ai:${authed.userId || 'anon'}:${req.ip || 'unknown'}`;
  },
});

function requireAuth(req: AuthedRequest, res: Response, next: NextFunction): void {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Authentication required. Please sign in.' });
    return;
  }
  const token = authHeader.slice('Bearer '.length).trim();
  if (!token || token.length > 1024) {
    res.status(401).json({ error: 'Invalid session token.' });
    return;
  }
  const decoded = verifySessionToken(token);
  if (!decoded) {
    res.status(401).json({ error: 'Session expired or invalid. Please sign in again.' });
    return;
  }
  const user = db.getUserById(decoded.sub);
  if (!user) {
    res.status(401).json({ error: 'Account not found.' });
    return;
  }
  req.userId = user.id;
  next();
}

function getSafeReason(err: unknown, fallback = 'External service unavailable'): string {
  if (err instanceof Error && err.message) {
    return sanitizePlainText(err.message, 160) || fallback;
  }
  return fallback;
}

export function createApiRouter(): express.Router {
  const router = express.Router();

  router.get('/health', (_req, res) => {
    res.json({ ok: true, geminiConfigured: Boolean(process.env.GEMINI_API_KEY?.trim()) });
  });

  // Auth routes
  router.post('/auth/register', authLimiter, (req, res) => {
    const parsed = parseBody(registerSchema, req.body, res);
    if (!parsed) return;

    try {
      const user = db.createUser({
        name: parsed.name,
        email: parsed.email,
        password: parsed.password,
        university: parsed.university,
        major: parsed.major,
        graduationYear: parsed.graduationYear,
        careerGoal: parsed.careerGoal,
      });
      const token = createSessionToken(user.id, user.email);
      res.status(201).json({ token, workspace: user.workspace });
    } catch (err) {
      if ((err as Error).message === 'EMAIL_EXISTS') {
        res.status(409).json({ error: 'An account with this email already exists. Please sign in.' });
        return;
      }
      res.status(500).json({ error: 'Could not create account.' });
    }
  });

  router.post('/auth/login', authLimiter, (req, res) => {
    const parsed = parseBody(loginSchema, req.body, res);
    if (!parsed) return;

    const user = db.getUserByEmail(parsed.email);
    if (!user || !verifyPassword(parsed.password, user.passwordHash)) {
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }
    const token = createSessionToken(user.id, user.email);
    res.json({ token, workspace: user.workspace });
  });

  router.post('/auth/demo', authLimiter, (_req, res) => {
    const demoUser = db.getDemoUser();
    const token = createSessionToken(demoUser.id, demoUser.email);
    res.json({ token, workspace: demoUser.workspace });
  });

  // Workspace routes (authenticated & user-owned)
  router.get('/workspace', requireAuth, (req: AuthedRequest, res) => {
    const user = db.getUserById(req.userId!);
    if (!user) {
      res.status(404).json({ error: 'Workspace not found.' });
      return;
    }
    res.json({ workspace: user.workspace });
  });

  router.put('/profile', requireAuth, (req: AuthedRequest, res) => {
    const parsed = parseBody(profileUpdateSchema, req.body, res);
    if (!parsed) return;

    try {
      const workspace = db.updateWorkspace(req.userId!, (ws) => {
        if (parsed.name && parsed.name.length >= 2) ws.profile.name = parsed.name;
        if (parsed.university !== undefined) ws.profile.university = parsed.university;
        if (parsed.major !== undefined) ws.profile.major = parsed.major;
        if (parsed.graduationYear !== undefined) ws.profile.graduationYear = parsed.graduationYear;
        if (parsed.careerGoal && parsed.careerGoal.length >= 2) ws.profile.careerGoal = parsed.careerGoal;
        if (parsed.experienceLevel !== undefined) ws.profile.experienceLevel = parsed.experienceLevel;
        if (parsed.bio !== undefined) ws.profile.bio = parsed.bio;
        if (parsed.skills !== undefined) {
          ws.profile.skills = parsed.skills.map((s) => ({
            name: s.name,
            level: Math.min(100, Math.max(0, Math.round(s.level))),
            category: s.category,
          }));
        }
        if (parsed.interests !== undefined) {
          ws.profile.interests = parsed.interests;
        }
        ws.internships = computeInternshipMatchScores(ws.internships, ws.profile);
        ws.activities = [
          {
            id: `act-${crypto.randomUUID()}`,
            title: 'Profile Updated',
            detail: `Career target set to ${ws.profile.careerGoal}`,
            timestamp: 'Just now',
            type: 'assessment',
          },
          ...ws.activities.slice(0, 9),
        ];
        return ws;
      });
      res.json({ workspace });
    } catch {
      res.status(500).json({ error: 'Failed to update profile.' });
    }
  });

  // Daily Tasks
  router.post('/tasks', requireAuth, (req: AuthedRequest, res) => {
    const parsed = parseBody(addTaskSchema, req.body, res);
    if (!parsed) return;

    const workspace = db.updateWorkspace(req.userId!, (ws) => {
      ws.tasks = [
        {
          id: `task-${crypto.randomUUID()}`,
          title: parsed.title,
          category: parsed.category,
          estimatedMinutes: parsed.estimatedMinutes,
          completed: false,
          dueLabel: parsed.dueLabel,
        },
        ...ws.tasks.slice(0, 49),
      ];
      ws.activities = [
        {
          id: `act-${crypto.randomUUID()}`,
          title: 'Added Daily Task',
          detail: parsed.title.slice(0, 100),
          timestamp: 'Just now',
          type: 'task',
        },
        ...ws.activities.slice(0, 9),
      ];
      return ws;
    });
    res.status(201).json({ workspace });
  });

  router.patch('/tasks/:taskId/toggle', requireAuth, (req: AuthedRequest, res) => {
    const taskId = parseSafeParam(req.params.taskId, res, 'task');
    if (!taskId) return;

    const existing = db.getUserById(req.userId!);
    if (!existing || !existing.workspace.tasks.some((t) => t.id === taskId)) {
      res.status(404).json({ error: 'Task not found.' });
      return;
    }

    const workspace = db.updateWorkspace(req.userId!, (ws) => {
      let toggledTitle = '';
      let nowDone = false;
      ws.tasks = ws.tasks.map((t) => {
        if (t.id === taskId) {
          toggledTitle = t.title;
          nowDone = !t.completed;
          return { ...t, completed: nowDone };
        }
        return t;
      });
      if (toggledTitle && nowDone) {
        ws.activities = [
          {
            id: `act-${crypto.randomUUID()}`,
            title: 'Completed Daily Task',
            detail: toggledTitle,
            timestamp: 'Just now',
            type: 'task',
          },
          ...ws.activities.slice(0, 9),
        ];
      }
      return ws;
    });
    res.json({ workspace });
  });

  router.delete('/tasks/:taskId', requireAuth, (req: AuthedRequest, res) => {
    const taskId = parseSafeParam(req.params.taskId, res, 'task');
    if (!taskId) return;

    const existing = db.getUserById(req.userId!);
    if (!existing || !existing.workspace.tasks.some((t) => t.id === taskId)) {
      res.status(404).json({ error: 'Task not found.' });
      return;
    }

    const workspace = db.updateWorkspace(req.userId!, (ws) => {
      ws.tasks = ws.tasks.filter((t) => t.id !== taskId);
      return ws;
    });
    res.json({ workspace });
  });

  // Roadmap Milestone Toggle
  router.patch('/roadmap/milestone/:milestoneId/toggle', requireAuth, (req: AuthedRequest, res) => {
    const milestoneId = parseSafeParam(req.params.milestoneId, res, 'milestone');
    if (!milestoneId) return;

    const existing = db.getUserById(req.userId!);
    const hasMilestone = existing?.workspace.roadmap.some((phase) =>
      phase.milestones.some((ms) => ms.id === milestoneId)
    );
    if (!hasMilestone) {
      res.status(404).json({ error: 'Roadmap milestone not found.' });
      return;
    }

    const workspace = db.updateWorkspace(req.userId!, (ws) => {
      let matchedTitle = '';
      let nowDone = false;
      ws.roadmap = ws.roadmap.map((phase) => ({
        ...phase,
        milestones: phase.milestones.map((ms) => {
          if (ms.id === milestoneId) {
            matchedTitle = ms.title;
            nowDone = !ms.completed;
            return { ...ms, completed: nowDone };
          }
          return ms;
        }),
      }));

      const allMilestones = ws.roadmap.flatMap((p) => p.milestones);
      const completedCount = allMilestones.filter((m) => m.completed).length;
      if (completedCount >= 3) {
        ws.achievements = ws.achievements.map((a) =>
          a.id === 'ach-3' ? { ...a, earned: true, earnedDate: a.earnedDate || 'Today' } : a
        );
      }

      if (matchedTitle) {
        ws.activities = [
          {
            id: `act-${crypto.randomUUID()}`,
            title: nowDone ? 'Completed Roadmap Milestone' : 'Reopened Roadmap Milestone',
            detail: `${matchedTitle} (${completedCount}/${allMilestones.length} done)`,
            timestamp: 'Just now',
            type: 'roadmap',
          },
          ...ws.activities.slice(0, 9),
        ];
      }
      return ws;
    });
    res.json({ workspace });
  });

  // Projects
  router.patch('/projects/:projectId/toggle-save', requireAuth, (req: AuthedRequest, res) => {
    const projectId = parseSafeParam(req.params.projectId, res, 'project');
    if (!projectId) return;

    const existing = db.getUserById(req.userId!);
    if (!existing || !existing.workspace.projects.some((p) => p.id === projectId)) {
      res.status(404).json({ error: 'Project not found.' });
      return;
    }

    const workspace = db.updateWorkspace(req.userId!, (ws) => {
      ws.projects = ws.projects.map((p) => (p.id === projectId ? { ...p, saved: !p.saved } : p));
      return ws;
    });
    res.json({ workspace });
  });

  router.patch('/projects/:projectId/status', requireAuth, (req: AuthedRequest, res) => {
    const projectId = parseSafeParam(req.params.projectId, res, 'project');
    if (!projectId) return;

    const parsed = parseBody(projectStatusSchema, req.body, res);
    if (!parsed) return;

    const existing = db.getUserById(req.userId!);
    if (!existing || !existing.workspace.projects.some((p) => p.id === projectId)) {
      res.status(404).json({ error: 'Project not found.' });
      return;
    }

    const workspace = db.updateWorkspace(req.userId!, (ws) => {
      let projectTitle = '';
      ws.projects = ws.projects.map((p) => {
        if (p.id === projectId) {
          projectTitle = p.title;
          return { ...p, status: parsed.status };
        }
        return p;
      });

      if (ws.projects.some((p) => p.status === 'completed')) {
        ws.achievements = ws.achievements.map((a) =>
          a.id === 'ach-6' ? { ...a, earned: true, earnedDate: a.earnedDate || 'Today' } : a
        );
      }

      if (projectTitle) {
        const label =
          parsed.status === 'completed'
            ? 'Completed Portfolio Project'
            : parsed.status === 'in_progress'
              ? 'Started Portfolio Project'
              : 'Reset Portfolio Project';
        ws.activities = [
          {
            id: `act-${crypto.randomUUID()}`,
            title: label,
            detail: projectTitle,
            timestamp: 'Just now',
            type: 'roadmap',
          },
          ...ws.activities.slice(0, 9),
        ];
      }
      return ws;
    });
    res.json({ workspace });
  });

  // Hackathons & Internships
  router.patch('/hackathons/:id/action', requireAuth, (req: AuthedRequest, res) => {
    const id = parseSafeParam(req.params.id, res, 'hackathon');
    if (!id) return;

    const parsed = parseBody(opportunityActionSchema, req.body, res);
    if (!parsed) return;

    const existing = db.getUserById(req.userId!);
    if (!existing || !existing.workspace.hackathons.some((h) => h.id === id)) {
      res.status(404).json({ error: 'Hackathon not found.' });
      return;
    }

    const workspace = db.updateWorkspace(req.userId!, (ws) => {
      let title = '';
      let nowActive = false;
      ws.hackathons = ws.hackathons.map((h) => {
        if (h.id === id) {
          title = h.title;
          if (parsed.action === 'bookmark') {
            nowActive = !h.bookmarked;
            return { ...h, bookmarked: nowActive };
          }
          nowActive = !h.applied;
          return { ...h, applied: nowActive };
        }
        return h;
      });
      if (title) {
        ws.achievements = ws.achievements.map((a) =>
          a.id === 'ach-4' ? { ...a, earned: true, earnedDate: a.earnedDate || 'Today' } : a
        );
        ws.activities = [
          {
            id: `act-${crypto.randomUUID()}`,
            title:
              parsed.action === 'apply'
                ? nowActive
                  ? 'Registered for Hackathon'
                  : 'Unmarked Hackathon Registration'
                : nowActive
                  ? 'Bookmarked Hackathon'
                  : 'Removed Hackathon Bookmark',
            detail: title,
            timestamp: 'Just now',
            type: 'opportunity',
          },
          ...ws.activities.slice(0, 9),
        ];
      }
      return ws;
    });
    res.json({ workspace });
  });

  router.post('/hackathons/refresh', requireAuth, aiLimiter, async (req: AuthedRequest, res) => {
    const user = db.getUserById(req.userId!);
    if (!user) {
      res.status(404).json({ error: 'User not found.' });
      return;
    }

    let liveListings: HackathonItem[] = [];
    let warning: string | undefined;

    try {
      const resp = await fetch('https://devpost.com/api/hackathons?status[]=open&status[]=upcoming&order_by=deadline', {
        signal: AbortSignal.timeout(3500),
        headers: { Accept: 'application/json', 'User-Agent': 'CareerOS/1.0' },
      });
      if (!resp.ok) {
        throw new Error(`Feed HTTP ${resp.status}`);
      }
      const data = (await resp.json()) as {
        hackathons?: Array<{
          id?: number;
          title?: string;
          organization_name?: string;
          displayed_location?: { location?: string };
          submission_period_dates?: string;
          url?: string;
          themes?: Array<{ name?: string }>;
          prize_amount?: string;
        }>;
      };
      const rawList = Array.isArray(data.hackathons) ? data.hackathons : [];
      liveListings = rawList
        .map((item, idx): HackathonItem | null => {
          const safeUrl = sanitizeHttpUrl(item.url);
          if (!item.title || !safeUrl) return null;

          const cleanPrize = sanitizePlainText(String(item.prize_amount || '$10,000+ in prizes'), 80);
          const locationLabel = sanitizePlainText(item.displayed_location?.location || 'Online', 80);
          const isOnline = locationLabel.toLowerCase().includes('online');
          const themeNames = (item.themes || [])
            .map((t) => sanitizePlainText(t.name || '', 30))
            .filter(Boolean);
          const joinedThemes = themeNames.join(' ').toLowerCase();
          const domain: HackathonItem['domain'] = joinedThemes.includes('ai') || joinedThemes.includes('machine')
            ? 'AI/ML'
            : joinedThemes.includes('fintech') || joinedThemes.includes('finance')
              ? 'FinTech'
              : joinedThemes.includes('web')
                ? 'Web/Full-Stack'
                : 'Open Innovation';

          return {
            id: `live-devpost-${item.id || idx}`,
            title: sanitizePlainText(String(item.title), 120),
            organizer: sanitizePlainText(String(item.organization_name || 'Devpost Organizer'), 80),
            mode: isOnline ? 'Online' : 'Hybrid',
            location: locationLabel || 'Online',
            dateLabel: sanitizePlainText(String(item.submission_period_dates || 'Upcoming 2026–2027'), 60),
            deadline: 'See Event Page',
            daysLeft: 14 + idx * 5,
            prizePool: cleanPrize || 'Prizes & Recognition',
            eligibility: 'Open to eligible student & public participants (verify event rules)',
            domain,
            themes: themeNames.length > 0 ? themeNames.slice(0, 3) : [domain, 'Software'],
            matchScore: Math.max(76, 92 - idx * 3),
            registrationUrl: safeUrl,
            sourceType: 'live',
            bookmarked: false,
            applied: false,
          };
        })
        .filter((x): x is HackathonItem => x !== null)
        .slice(0, 4);
    } catch (err) {
      const reason = getSafeReason(err, 'External feed unreachable');
      warning = `Live hackathon feed unavailable (${reason}). Showing labeled sample upcoming hackathons.`;
    }

    const workspace = db.updateWorkspace(req.userId!, (ws) => {
      const prevMap = new Map(ws.hackathons.map((h) => [h.id, h]));
      if (liveListings.length > 0) {
        const mergedLive = liveListings.map((item) => {
          const prev = prevMap.get(item.id);
          return prev ? { ...item, bookmarked: prev.bookmarked, applied: prev.applied } : item;
        });
        const trackedSamples = ws.hackathons.filter(
          (h) => h.sourceType === 'sample' && (h.bookmarked || h.applied)
        );
        ws.hackathons = [...mergedLive, ...trackedSamples].slice(0, 7);
      } else {
        ws.hackathons = buildSeedHackathons().map((item) => {
          const prev = prevMap.get(item.id);
          return prev ? { ...item, bookmarked: prev.bookmarked, applied: prev.applied } : item;
        });
      }
      return ws;
    });

    res.json({
      workspace,
      source: liveListings.length > 0 ? 'live' : 'sample',
      warning,
    });
  });

  router.patch('/internships/:id/action', requireAuth, (req: AuthedRequest, res) => {
    const id = parseSafeParam(req.params.id, res, 'internship');
    if (!id) return;

    const parsed = parseBody(opportunityActionSchema, req.body, res);
    if (!parsed) return;

    const existing = db.getUserById(req.userId!);
    if (!existing || !existing.workspace.internships.some((i) => i.id === id)) {
      res.status(404).json({ error: 'Internship not found.' });
      return;
    }

    const workspace = db.updateWorkspace(req.userId!, (ws) => {
      let label = '';
      let nowActive = false;
      ws.internships = ws.internships.map((item) => {
        if (item.id === id) {
          label = `${item.role} at ${item.company}`;
          if (parsed.action === 'bookmark') {
            nowActive = !item.bookmarked;
            return { ...item, bookmarked: nowActive };
          }
          nowActive = !item.applied;
          return { ...item, applied: nowActive };
        }
        return item;
      });
      if (label) {
        ws.achievements = ws.achievements.map((a) =>
          a.id === 'ach-4' ? { ...a, earned: true, earnedDate: a.earnedDate || 'Today' } : a
        );
        ws.activities = [
          {
            id: `act-${crypto.randomUUID()}`,
            title:
              parsed.action === 'apply'
                ? nowActive
                  ? 'Logged Internship Application'
                  : 'Unmarked Internship Application'
                : nowActive
                  ? 'Saved Internship'
                  : 'Removed Saved Internship',
            detail: label,
            timestamp: 'Just now',
            type: 'opportunity',
          },
          ...ws.activities.slice(0, 9),
        ];
      }
      return ws;
    });
    res.json({ workspace });
  });

  router.post('/internships/refresh', requireAuth, (req: AuthedRequest, res) => {
    const workspace = db.updateWorkspace(req.userId!, (ws) => {
      const prevMap = new Map(ws.internships.map((i) => [i.id, i]));
      const refreshed = buildSeedInternships().map((item) => {
        const prev = prevMap.get(item.id);
        return prev ? { ...item, bookmarked: prev.bookmarked, applied: prev.applied } : item;
      });
      ws.internships = computeInternshipMatchScores(refreshed, ws.profile).sort(
        (a, b) => b.matchScore - a.matchScore
      );
      return ws;
    });
    res.json({
      workspace,
      warning:
        'Live external job-board APIs are not connected; showing labeled sample internships scored against your current profile skills and career goal.',
    });
  });

  // Server-Side Gemini AI Routes (Authenticated + Rate-Limited + Zod-Validated)
  router.post('/ai/assessment', requireAuth, aiLimiter, async (req: AuthedRequest, res) => {
    const parsed = parseBody(assessmentSchema, req.body, res);
    if (!parsed) return;

    let result;
    let warning: string | undefined;

    try {
      result = await runCareerAssessment(parsed);
    } catch (err) {
      const reason = getSafeReason(err, 'External Gemini service is currently unavailable.');
      warning = `Live Gemini analysis failed (${reason}). Showing labeled sample career results so you can still compare paths and pick a goal.`;
      result = buildSampleAssessmentFallback(parsed, reason);
    }

    const workspace = db.updateWorkspace(req.userId!, (ws) => {
      ws.lastAssessment = result;
      ws.profile.interests = result.identifiedInterests.slice(0, 8);
      ws.profile.major = `${parsed.educationLevel} · ${parsed.branch}`;
      ws.achievements = ws.achievements.map((a) =>
        a.id === 'ach-1' ? { ...a, earned: true, earnedDate: a.earnedDate || 'Today' } : a
      );
      ws.activities = [
        {
          id: `act-${crypto.randomUUID()}`,
          title: result.isSampleFallback ? 'Ran Sample Career Assessment' : 'Completed AI Career Assessment',
          detail: `Top match: ${result.recommendedRoles[0]?.role || parsed.careerGoals} (${result.recommendedRoles[0]?.fitScore || 88}% fit)`,
          timestamp: 'Just now',
          type: 'assessment',
        },
        ...ws.activities.slice(0, 9),
      ];
      return ws;
    });

    res.json({ result, workspace, warning });
  });

  router.post('/career-goal/select', requireAuth, aiLimiter, async (req: AuthedRequest, res) => {
    const parsed = parseBody(selectCareerGoalSchema, req.body, res);
    if (!parsed) return;

    const user = db.getUserById(req.userId!);
    if (!user) {
      res.status(404).json({ error: 'User not found.' });
      return;
    }

    let nextRoadmap = user.workspace.roadmap;
    let warning: string | undefined;

    if (parsed.generateRoadmap) {
      try {
        nextRoadmap = await generateLearningRoadmap({
          careerGoal: parsed.careerGoal,
          weeklyHours: parsed.weeklyHours,
          timeframeWeeks: 9,
          currentSkills: user.workspace.profile.skills.map((s) => s.name),
        });
      } catch (err) {
        const reason = getSafeReason(err, 'Gemini service unavailable.');
        warning = `Goal updated to ${parsed.careerGoal}. Live Gemini roadmap generation failed (${reason}); loaded a structured sample roadmap with free resources instead.`;
        nextRoadmap = buildSampleRoadmapFallback(parsed.careerGoal, 9);
      }
    }

    const workspace = db.updateWorkspace(req.userId!, (ws) => {
      ws.profile.careerGoal = parsed.careerGoal;
      if (parsed.generateRoadmap) {
        ws.roadmap = nextRoadmap;
      }
      ws.activities = [
        {
          id: `act-${crypto.randomUUID()}`,
          title: 'Selected Primary Career Goal',
          detail: parsed.generateRoadmap
            ? `${parsed.careerGoal} · Personalized 3-level roadmap generated`
            : parsed.careerGoal,
          timestamp: 'Just now',
          type: 'roadmap',
        },
        ...ws.activities.slice(0, 9),
      ];
      return ws;
    });

    res.json({ workspace, warning });
  });

  router.post('/ai/roadmap', requireAuth, aiLimiter, async (req: AuthedRequest, res) => {
    const parsed = parseBody(generateRoadmapSchema, req.body, res);
    if (!parsed) return;

    const user = db.getUserById(req.userId!);
    if (!user) {
      res.status(404).json({ error: 'User not found.' });
      return;
    }

    const goal = parsed.careerGoal || user.workspace.profile.careerGoal;
    let phases;
    let warning: string | undefined;

    try {
      phases = await generateLearningRoadmap({
        careerGoal: goal,
        weeklyHours: parsed.weeklyHours,
        timeframeWeeks: parsed.timeframeWeeks,
        currentSkills: user.workspace.profile.skills.map((s) => s.name),
      });
    } catch (err) {
      const reason = getSafeReason(err, 'Gemini service unavailable.');
      warning = `Live Gemini roadmap generation failed (${reason}). Loaded a structured sample roadmap for ${goal} with free resources.`;
      phases = buildSampleRoadmapFallback(goal, parsed.timeframeWeeks);
    }

    const workspace = db.updateWorkspace(req.userId!, (ws) => {
      ws.profile.careerGoal = goal;
      ws.roadmap = phases;
      ws.activities = [
        {
          id: `act-${crypto.randomUUID()}`,
          title: 'Generated Personalized Roadmap',
          detail: `3-level plan (Beginner → Advanced) for ${goal}`,
          timestamp: 'Just now',
          type: 'roadmap',
        },
        ...ws.activities.slice(0, 9),
      ];
      return ws;
    });
    res.json({ workspace, warning });
  });

  router.post('/ai/skill-gap', requireAuth, aiLimiter, async (req: AuthedRequest, res) => {
    const parsed = parseBody(skillGapSchema, req.body, res);
    if (!parsed) return;

    const user = db.getUserById(req.userId!);
    if (!user) {
      res.status(404).json({ error: 'User not found.' });
      return;
    }

    const role = parsed.targetRole || user.workspace.profile.careerGoal;
    const effectiveSkills =
      parsed.skills && parsed.skills.length > 0 ? parsed.skills : user.workspace.profile.skills;

    let skillGaps;
    let warning: string | undefined;

    try {
      skillGaps = await analyzeSkillGaps({
        targetRole: role,
        skills: effectiveSkills,
      });
    } catch (err) {
      const reason = getSafeReason(err, 'Gemini service unavailable.');
      warning = `Live Gemini skill gap analysis failed (${reason}). Showing labeled sample skill gap results for ${role}.`;
      skillGaps = buildSampleSkillGapFallback(role, effectiveSkills);
    }

    const workspace = db.updateWorkspace(req.userId!, (ws) => {
      ws.skillGaps = skillGaps;
      ws.activities = [
        {
          id: `act-${crypto.randomUUID()}`,
          title: warning ? 'Ran Sample Skill Gap Audit' : 'Updated Skill Gap Analysis',
          detail: `Analyzed ${skillGaps.length} competencies for ${role}`,
          timestamp: 'Just now',
          type: 'assessment',
        },
        ...ws.activities.slice(0, 9),
      ];
      return ws;
    });
    res.json({ workspace, warning });
  });

  router.post('/ai/projects', requireAuth, aiLimiter, async (req: AuthedRequest, res) => {
    const parsed = parseBody(generateProjectsSchema, req.body, res);
    if (!parsed) return;

    const user = db.getUserById(req.userId!);
    if (!user) {
      res.status(404).json({ error: 'User not found.' });
      return;
    }

    const goal = parsed.careerGoal || user.workspace.profile.careerGoal;
    const topic = parsed.focusTopic || 'Production Full-Stack & AI Systems';

    let ideas;
    let warning: string | undefined;

    try {
      ideas = await generateProjectIdeas({
        careerGoal: goal,
        experienceLevel: user.workspace.profile.experienceLevel,
        skills: user.workspace.profile.skills.map((s) => ({ name: s.name, level: s.level })),
        focusTopic: topic,
      });
    } catch (err) {
      const reason = getSafeReason(err, 'Gemini service unavailable.');
      warning = `Live Gemini project generation failed (${reason}). Showing labeled sample project recommendations for ${goal}.`;
      ideas = buildSampleProjectsFallback(
        goal,
        topic,
        user.workspace.profile.skills.map((s) => ({ name: s.name, level: s.level }))
      );
    }

    const workspace = db.updateWorkspace(req.userId!, (ws) => {
      const savedOrActive = ws.projects.filter(
        (p) => p.saved || p.status === 'in_progress' || p.status === 'completed'
      );
      const merged = [...ideas];
      for (const existing of savedOrActive) {
        if (!merged.some((m) => m.title.toLowerCase() === existing.title.toLowerCase())) {
          merged.push(existing);
        }
      }
      ws.projects = merged.slice(0, 6);
      ws.activities = [
        {
          id: `act-${crypto.randomUUID()}`,
          title: warning ? 'Loaded Sample Portfolio Projects' : 'Generated Portfolio Projects',
          detail: `${ideas.length} tiered project specs for ${goal}`,
          timestamp: 'Just now',
          type: 'roadmap',
        },
        ...ws.activities.slice(0, 9),
      ];
      return ws;
    });
    res.json({ workspace, warning });
  });

  router.post('/ai/resume-build', requireAuth, aiLimiter, async (req: AuthedRequest, res) => {
    const parsed = parseBody(resumeBuildSchema, req.body, res);
    if (!parsed) return;

    const user = db.getUserById(req.userId!);
    if (!user) {
      res.status(404).json({ error: 'User not found.' });
      return;
    }

    const goal = parsed.targetRole || user.workspace.profile.careerGoal;
    let resume;
    let warning: string | undefined;

    try {
      resume = await generateTailoredResume({
        workspace: user.workspace,
        targetRole: goal,
        highlightNote: parsed.highlightNote,
      });
    } catch (err) {
      const reason = getSafeReason(err, 'Gemini service unavailable.');
      warning = `Live Gemini resume builder failed (${reason}). Loaded a sample ATS resume draft from your profile and projects.`;
      resume = buildSampleResumeFallback(user.workspace, goal);
    }

    const workspace = db.updateWorkspace(req.userId!, (ws) => {
      ws.lastGeneratedResume = resume;
      ws.activities = [
        {
          id: `act-${crypto.randomUUID()}`,
          title: warning ? 'Drafted Sample ATS Resume' : 'Generated Tailored ATS Resume',
          detail: `Target role: ${goal}`,
          timestamp: 'Just now',
          type: 'prep',
        },
        ...ws.activities.slice(0, 9),
      ];
      return ws;
    });

    res.json({ resume, workspace, warning });
  });

  router.post('/ai/resume-review', requireAuth, aiLimiter, async (req: AuthedRequest, res) => {
    const parsed = parseBody(resumeReviewSchema, req.body, res);
    if (!parsed) return;

    let review;
    let warning: string | undefined;

    try {
      review = await reviewResumeText({
        targetRole: parsed.targetRole,
        resumeText: parsed.resumeText,
      });
    } catch (err) {
      const reason = getSafeReason(err, 'Gemini service unavailable.');
      warning = `Live Gemini resume audit failed (${reason}). Showing labeled sample ATS feedback.`;
      review = buildSampleResumeReviewFallback(parsed.targetRole, parsed.resumeText);
    }

    const workspace = db.updateWorkspace(req.userId!, (ws) => {
      ws.activities = [
        {
          id: `act-${crypto.randomUUID()}`,
          title: warning ? 'Sample ATS Resume Review' : 'Completed AI Resume Review',
          detail: `ATS alignment score: ${review.atsScore}/100`,
          timestamp: 'Just now',
          type: 'prep',
        },
        ...ws.activities.slice(0, 9),
      ];
      return ws;
    });
    res.json({ review, workspace, warning });
  });

  router.post('/ai/interview-questions', requireAuth, aiLimiter, async (req: AuthedRequest, res) => {
    const parsed = parseBody(interviewQuestionsSchema, req.body, res);
    if (!parsed) return;

    let pack;
    let warning: string | undefined;

    try {
      pack = await generateInterviewQuestions({
        targetRole: parsed.targetRole,
        focusArea: parsed.focusArea,
      });
    } catch (err) {
      const reason = getSafeReason(err, 'Gemini service unavailable.');
      warning = `Live Gemini question generation failed (${reason}). Loaded labeled sample practice questions for ${parsed.targetRole}.`;
      pack = buildSampleInterviewPackFallback(parsed.targetRole, parsed.focusArea);
    }

    res.json({ pack, warning });
  });

  router.post('/ai/interview-evaluate', requireAuth, aiLimiter, async (req: AuthedRequest, res) => {
    const parsed = parseBody(interviewEvaluateSchema, req.body, res);
    if (!parsed) return;

    let feedback;
    let warning: string | undefined;

    try {
      feedback = await evaluateInterviewAnswer({
        question: parsed.question,
        answer: parsed.answer,
        targetRole: parsed.targetRole,
      });
    } catch (err) {
      const reason = getSafeReason(err, 'Gemini service unavailable.');
      warning = `Live Gemini answer evaluation failed (${reason}). Showing labeled sample interview feedback.`;
      feedback = buildSampleInterviewFeedbackFallback(parsed.targetRole, parsed.answer);
    }

    const workspace = db.updateWorkspace(req.userId!, (ws) => {
      if (feedback.score >= 80) {
        ws.achievements = ws.achievements.map((a) =>
          a.id === 'ach-5' ? { ...a, earned: true, earnedDate: 'Today' } : a
        );
      }
      ws.activities = [
        {
          id: `act-${crypto.randomUUID()}`,
          title: warning ? 'Sample Mock Interview Score' : 'Evaluated Mock Interview Answer',
          detail: `Scored ${feedback.score}/100 on practice prompt`,
          timestamp: 'Just now',
          type: 'prep',
        },
        ...ws.activities.slice(0, 9),
      ];
      return ws;
    });
    res.json({ feedback, workspace, warning });
  });

  router.post('/ai/assistant', requireAuth, aiLimiter, async (req: AuthedRequest, res) => {
    const parsed = parseBody(assistantMessageSchema, req.body, res);
    if (!parsed) return;

    const user = db.getUserById(req.userId!);
    if (!user) {
      res.status(404).json({ error: 'User not found.' });
      return;
    }

    let result;
    let warning: string | undefined;

    try {
      result = await askCareerAssistant({
        workspace: user.workspace,
        message: parsed.message,
      });
    } catch (err) {
      const reason = getSafeReason(err, 'Gemini service unavailable.');
      warning = `Live Gemini mentor unavailable (${reason}). Generated a sample context-aware response from your workspace data.`;
      result = buildSampleAssistantFallback(user.workspace, parsed.message);
    }

    const nowLabel = new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
    const workspace = db.updateWorkspace(req.userId!, (ws) => {
      ws.chatHistory = [
        ...ws.chatHistory,
        {
          id: `msg-${crypto.randomUUID()}`,
          role: 'user' as const,
          content: parsed.message,
          timestamp: nowLabel,
        },
        {
          id: `msg-${crypto.randomUUID()}`,
          role: 'assistant' as const,
          content: result.reply,
          timestamp: nowLabel,
          nextBestActions: result.nextBestActions,
        },
      ].slice(-30);
      return ws;
    });

    res.json({ reply: result.reply, nextBestActions: result.nextBestActions, workspace, warning });
  });

  router.delete('/ai/assistant', requireAuth, (req: AuthedRequest, res) => {
    const workspace = db.updateWorkspace(req.userId!, (ws) => {
      ws.chatHistory = [
        {
          id: `chat-reset-${crypto.randomUUID()}`,
          role: 'assistant' as const,
          content: `Started a fresh mentoring session for ${ws.profile.careerGoal}. Your readiness is ${ws.profile.readinessScore}/100 and your roadmap is ${ws.profile.learningProgress}% complete. What would you like to tackle next?`,
          timestamp: 'Just now',
          nextBestActions: [
            {
              title: 'Inspect high-priority skill gaps',
              reason: 'Target the skills with highest readiness leverage.',
              targetRoute: 'skill-gap' as const,
              actionLabel: 'Open Skill Gap Analyzer',
            },
            {
              title: 'Continue Learning Roadmap',
              reason: `${ws.profile.learningProgress}% completed so far.`,
              targetRoute: 'roadmap' as const,
              actionLabel: 'Open Learning Roadmap',
            },
          ],
        },
      ];
      return ws;
    });
    res.json({ workspace });
  });

  return router;
}
