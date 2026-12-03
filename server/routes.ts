import express, { type NextFunction, type Request, type Response } from 'express';
import crypto from 'crypto';
import type { HackathonItem } from '../src/types';
import {
  buildSeedHackathons,
  buildSeedInternships,
  computeInternshipMatchScores,
  createSessionToken,
  db,
  verifyPassword,
  verifySessionToken,
} from './db';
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
} from './gemini';

interface AuthedRequest extends Request {
  userId?: string;
}

function requireAuth(req: AuthedRequest, res: Response, next: NextFunction): void {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Authentication required. Please sign in.' });
    return;
  }
  const token = authHeader.slice('Bearer '.length).trim();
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

function handleAiError(res: Response, err: unknown): void {
  const e = err as Error & { status?: number; statusCode?: number };
  const status = e.statusCode || e.status || 500;
  const message =
    e.message || 'AI request failed. Verify GEMINI_API_KEY in Settings > Secrets and try again.';
  res.status(status >= 400 && status < 600 ? status : 500).json({ error: message });
}

export function createApiRouter(): express.Router {
  const router = express.Router();

  router.get('/health', (_req, res) => {
    res.json({ ok: true, geminiConfigured: Boolean(process.env.GEMINI_API_KEY?.trim()) });
  });

  // Auth routes
  router.post('/auth/register', (req, res) => {
    const { name, email, password, university, major, graduationYear, careerGoal } = req.body ?? {};
    if (typeof name !== 'string' || name.trim().length < 2) {
      res.status(400).json({ error: 'Please enter your full name (at least 2 characters).' });
      return;
    }
    if (typeof email !== 'string' || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      res.status(400).json({ error: 'Please provide a valid email address.' });
      return;
    }
    if (typeof password !== 'string' || password.length < 8) {
      res.status(400).json({ error: 'Password must be at least 8 characters long.' });
      return;
    }

    try {
      const user = db.createUser({
        name: name.slice(0, 80),
        email: email.slice(0, 120),
        password,
        university: typeof university === 'string' ? university.slice(0, 100) : undefined,
        major: typeof major === 'string' ? major.slice(0, 100) : undefined,
        graduationYear: typeof graduationYear === 'string' ? graduationYear.slice(0, 10) : undefined,
        careerGoal: typeof careerGoal === 'string' ? careerGoal.slice(0, 80) : undefined,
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

  router.post('/auth/login', (req, res) => {
    const { email, password } = req.body ?? {};
    if (typeof email !== 'string' || typeof password !== 'string' || !email.trim() || !password) {
      res.status(400).json({ error: 'Email and password are required.' });
      return;
    }
    const user = db.getUserByEmail(email);
    if (!user || !verifyPassword(password, user.passwordHash)) {
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }
    const token = createSessionToken(user.id, user.email);
    res.json({ token, workspace: user.workspace });
  });

  router.post('/auth/demo', (_req, res) => {
    const demoUser = db.getDemoUser();
    const token = createSessionToken(demoUser.id, demoUser.email);
    res.json({ token, workspace: demoUser.workspace });
  });

  // Workspace routes
  router.get('/workspace', requireAuth, (req: AuthedRequest, res) => {
    const user = db.getUserById(req.userId!);
    if (!user) {
      res.status(404).json({ error: 'Workspace not found.' });
      return;
    }
    res.json({ workspace: user.workspace });
  });

  router.put('/profile', requireAuth, (req: AuthedRequest, res) => {
    const { name, university, major, graduationYear, careerGoal, experienceLevel, bio, skills, interests } =
      req.body ?? {};
    try {
      const workspace = db.updateWorkspace(req.userId!, (ws) => {
        if (typeof name === 'string' && name.trim().length >= 2) ws.profile.name = name.trim().slice(0, 80);
        if (typeof university === 'string') ws.profile.university = university.trim().slice(0, 100);
        if (typeof major === 'string') ws.profile.major = major.trim().slice(0, 100);
        if (typeof graduationYear === 'string') ws.profile.graduationYear = graduationYear.trim().slice(0, 10);
        if (typeof careerGoal === 'string' && careerGoal.trim()) ws.profile.careerGoal = careerGoal.trim().slice(0, 80);
        if (typeof experienceLevel === 'string') ws.profile.experienceLevel = experienceLevel.trim().slice(0, 60);
        if (typeof bio === 'string') ws.profile.bio = bio.trim().slice(0, 400);
        if (Array.isArray(skills)) {
          ws.profile.skills = skills
            .filter((s) => s && typeof s.name === 'string')
            .slice(0, 15)
            .map((s) => ({
              name: String(s.name).trim().slice(0, 50),
              level: Math.min(100, Math.max(0, Number(s.level) || 50)),
              category: typeof s.category === 'string' ? s.category.trim().slice(0, 40) : 'Core',
            }));
        }
        if (Array.isArray(interests)) {
          ws.profile.interests = interests
            .filter((i) => typeof i === 'string' && i.trim())
            .slice(0, 12)
            .map((i) => String(i).trim().slice(0, 40));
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
    const { title, category, estimatedMinutes, dueLabel } = req.body ?? {};
    if (typeof title !== 'string' || title.trim().length < 2) {
      res.status(400).json({ error: 'Task title must be at least 2 characters.' });
      return;
    }
    const workspace = db.updateWorkspace(req.userId!, (ws) => {
      ws.tasks = [
        {
          id: `task-${crypto.randomUUID()}`,
          title: title.trim().slice(0, 140),
          category: typeof category === 'string' && category.trim() ? category.trim().slice(0, 30) : 'Learning',
          estimatedMinutes: Math.min(240, Math.max(5, Number(estimatedMinutes) || 30)),
          completed: false,
          dueLabel: typeof dueLabel === 'string' && dueLabel.trim() ? dueLabel.trim().slice(0, 40) : 'Today',
        },
        ...ws.tasks,
      ];
      ws.activities = [
        {
          id: `act-${crypto.randomUUID()}`,
          title: 'Added Daily Task',
          detail: title.trim().slice(0, 100),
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
    const { taskId } = req.params;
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
    const { taskId } = req.params;
    const workspace = db.updateWorkspace(req.userId!, (ws) => {
      ws.tasks = ws.tasks.filter((t) => t.id !== taskId);
      return ws;
    });
    res.json({ workspace });
  });

  // Roadmap Milestone Toggle
  router.patch('/roadmap/milestone/:milestoneId/toggle', requireAuth, (req: AuthedRequest, res) => {
    const { milestoneId } = req.params;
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

  // Save/bookmark and update status on projects
  router.patch('/projects/:projectId/toggle-save', requireAuth, (req: AuthedRequest, res) => {
    const { projectId } = req.params;
    const workspace = db.updateWorkspace(req.userId!, (ws) => {
      ws.projects = ws.projects.map((p) => (p.id === projectId ? { ...p, saved: !p.saved } : p));
      return ws;
    });
    res.json({ workspace });
  });

  router.patch('/projects/:projectId/status', requireAuth, (req: AuthedRequest, res) => {
    const { projectId } = req.params;
    const { status } = req.body ?? {};
    if (status !== 'not_started' && status !== 'in_progress' && status !== 'completed') {
      res.status(400).json({ error: 'Invalid project status.' });
      return;
    }

    const workspace = db.updateWorkspace(req.userId!, (ws) => {
      let projectTitle = '';
      ws.projects = ws.projects.map((p) => {
        if (p.id === projectId) {
          projectTitle = p.title;
          return { ...p, status };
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
          status === 'completed'
            ? 'Completed Portfolio Project'
            : status === 'in_progress'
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

  router.patch('/hackathons/:id/action', requireAuth, (req: AuthedRequest, res) => {
    const { id } = req.params;
    const { action } = req.body ?? {};
    if (action !== 'bookmark' && action !== 'apply') {
      res.status(400).json({ error: 'Invalid hackathon action.' });
      return;
    }
    const workspace = db.updateWorkspace(req.userId!, (ws) => {
      let title = '';
      let nowActive = false;
      ws.hackathons = ws.hackathons.map((h) => {
        if (h.id === id) {
          title = h.title;
          if (action === 'bookmark') {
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
              action === 'apply'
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

  router.post('/hackathons/refresh', requireAuth, async (req: AuthedRequest, res) => {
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
        throw new Error(`HTTP ${resp.status}`);
      }
      const data = (await resp.json()) as {
        hackathons?: Array<{
          id?: number;
          title?: string;
          organization_name?: string;
          displayed_location?: { location?: string };
          submission_period_dates?: string;
          url?: string;
          open_state?: string;
          themes?: Array<{ name?: string }>;
          prize_amount?: string;
        }>;
      };
      const rawList = Array.isArray(data.hackathons) ? data.hackathons : [];
      liveListings = rawList
        .filter((item) => item.title && item.url && item.url.startsWith('https://'))
        .slice(0, 4)
        .map((item, idx) => {
          const cleanPrize = String(item.prize_amount || '$10,000+ in prizes')
            .replace(/<[^>]*>/g, '')
            .trim();
          const locationLabel = item.displayed_location?.location || 'Online';
          const isOnline = locationLabel.toLowerCase().includes('online');
          const themeNames = (item.themes || []).map((t) => t.name || '').filter(Boolean);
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
            title: String(item.title).slice(0, 120),
            organizer: String(item.organization_name || 'Devpost Organizer').slice(0, 80),
            mode: isOnline ? 'Online' : 'Hybrid',
            location: locationLabel.slice(0, 80),
            dateLabel: String(item.submission_period_dates || 'Upcoming 2026–2027').slice(0, 60),
            deadline: 'See Event Page',
            daysLeft: 14 + idx * 5,
            prizePool: cleanPrize || 'Prizes & Recognition',
            eligibility: 'Open to eligible student & public participants (verify event rules)',
            domain,
            themes: themeNames.length > 0 ? themeNames.slice(0, 3) : [domain, 'Software'],
            matchScore: Math.max(76, 92 - idx * 3),
            registrationUrl: String(item.url),
            sourceType: 'live' as const,
            bookmarked: false,
            applied: false,
          };
        });
    } catch (err) {
      const reason = (err as Error).message || 'External feed unreachable';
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
    const { id } = req.params;
    const { action } = req.body ?? {};
    if (action !== 'bookmark' && action !== 'apply') {
      res.status(400).json({ error: 'Invalid internship action.' });
      return;
    }
    const workspace = db.updateWorkspace(req.userId!, (ws) => {
      let label = '';
      let nowActive = false;
      ws.internships = ws.internships.map((item) => {
        if (item.id === id) {
          label = `${item.role} at ${item.company}`;
          if (action === 'bookmark') {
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
              action === 'apply'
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

  // Server-Side Gemini AI Routes
  router.post('/ai/assessment', requireAuth, async (req: AuthedRequest, res) => {
    const {
      interests,
      strengths,
      weaknesses,
      educationLevel,
      branch,
      careerGoals,
      preferredWorkStyle,
      currentSkills,
    } = req.body ?? {};

    if (!Array.isArray(interests) || interests.length === 0) {
      res.status(400).json({ error: 'Please select at least one interest area.' });
      return;
    }
    if (!Array.isArray(strengths) || strengths.length === 0) {
      res.status(400).json({ error: 'Please provide at least one personal or technical strength.' });
      return;
    }
    if (!Array.isArray(weaknesses) || weaknesses.length === 0) {
      res.status(400).json({ error: 'Please provide at least one growth area or weakness.' });
      return;
    }
    if (typeof educationLevel !== 'string' || !educationLevel.trim() || typeof branch !== 'string' || !branch.trim()) {
      res.status(400).json({ error: 'Please specify your education level and academic branch/major.' });
      return;
    }
    if (typeof careerGoals !== 'string' || careerGoals.trim().length < 2) {
      res.status(400).json({ error: 'Please describe your target career goal.' });
      return;
    }

    const input = {
      interests: interests.map((x) => String(x).trim()).filter(Boolean).slice(0, 12),
      strengths: strengths.map((x) => String(x).trim()).filter(Boolean).slice(0, 10),
      weaknesses: weaknesses.map((x) => String(x).trim()).filter(Boolean).slice(0, 10),
      educationLevel: educationLevel.trim().slice(0, 60),
      branch: branch.trim().slice(0, 80),
      careerGoals: careerGoals.trim().slice(0, 140),
      preferredWorkStyle: String(preferredWorkStyle || 'Product-focused engineering team').slice(0, 100),
      currentSkills: Array.isArray(currentSkills)
        ? currentSkills.map((x) => String(x).trim()).filter(Boolean).slice(0, 15)
        : [],
    };

    let result;
    let warning: string | undefined;

    try {
      result = await runCareerAssessment(input);
    } catch (err) {
      const reason = (err as Error).message || 'External Gemini service is currently unavailable.';
      warning = `Live Gemini analysis failed (${reason}). Showing labeled sample career results so you can still compare paths and pick a goal.`;
      result = buildSampleAssessmentFallback(input, reason);
    }

    const workspace = db.updateWorkspace(req.userId!, (ws) => {
      ws.lastAssessment = result;
      ws.profile.interests = result.identifiedInterests.slice(0, 8);
      ws.profile.major = `${input.educationLevel} · ${input.branch}`;
      ws.achievements = ws.achievements.map((a) =>
        a.id === 'ach-1' ? { ...a, earned: true, earnedDate: a.earnedDate || 'Today' } : a
      );
      ws.activities = [
        {
          id: `act-${crypto.randomUUID()}`,
          title: result.isSampleFallback ? 'Ran Sample Career Assessment' : 'Completed AI Career Assessment',
          detail: `Top match: ${result.recommendedRoles[0]?.role || input.careerGoals} (${result.recommendedRoles[0]?.fitScore || 88}% fit)`,
          timestamp: 'Just now',
          type: 'assessment',
        },
        ...ws.activities.slice(0, 9),
      ];
      return ws;
    });

    res.json({ result, workspace, warning });
  });

  router.post('/career-goal/select', requireAuth, async (req: AuthedRequest, res) => {
    const { careerGoal, generateRoadmap = true, weeklyHours = 10 } = req.body ?? {};
    if (typeof careerGoal !== 'string' || careerGoal.trim().length < 2) {
      res.status(400).json({ error: 'Please select a valid career goal.' });
      return;
    }

    const selectedGoal = careerGoal.trim().slice(0, 100);
    const user = db.getUserById(req.userId!);
    if (!user) {
      res.status(404).json({ error: 'User not found.' });
      return;
    }

    let nextRoadmap = user.workspace.roadmap;
    let warning: string | undefined;

    if (generateRoadmap) {
      try {
        nextRoadmap = await generateLearningRoadmap({
          careerGoal: selectedGoal,
          weeklyHours: Math.min(40, Math.max(3, Number(weeklyHours) || 10)),
          timeframeWeeks: 9,
          currentSkills: user.workspace.profile.skills.map((s) => s.name),
        });
      } catch (err) {
        const reason = (err as Error).message || 'Gemini service unavailable.';
        warning = `Goal updated to ${selectedGoal}. Live Gemini roadmap generation failed (${reason}); loaded a structured sample roadmap with free resources instead.`;
        nextRoadmap = buildSampleRoadmapFallback(selectedGoal, 9);
      }
    }

    const workspace = db.updateWorkspace(req.userId!, (ws) => {
      ws.profile.careerGoal = selectedGoal;
      if (generateRoadmap) {
        ws.roadmap = nextRoadmap;
      }
      ws.activities = [
        {
          id: `act-${crypto.randomUUID()}`,
          title: 'Selected Primary Career Goal',
          detail: generateRoadmap
            ? `${selectedGoal} · Personalized 3-level roadmap generated`
            : selectedGoal,
          timestamp: 'Just now',
          type: 'roadmap',
        },
        ...ws.activities.slice(0, 9),
      ];
      return ws;
    });

    res.json({ workspace, warning });
  });

  router.post('/ai/roadmap', requireAuth, async (req: AuthedRequest, res) => {
    const { careerGoal, weeklyHours, timeframeWeeks } = req.body ?? {};
    const user = db.getUserById(req.userId!);
    if (!user) {
      res.status(404).json({ error: 'User not found.' });
      return;
    }

    const goal = String(careerGoal || user.workspace.profile.careerGoal).trim();
    const weeks = Math.min(24, Math.max(4, Number(timeframeWeeks) || 9));
    const hours = Math.min(40, Math.max(3, Number(weeklyHours) || 10));

    let phases;
    let warning: string | undefined;

    try {
      phases = await generateLearningRoadmap({
        careerGoal: goal,
        weeklyHours: hours,
        timeframeWeeks: weeks,
        currentSkills: user.workspace.profile.skills.map((s) => s.name),
      });
    } catch (err) {
      const reason = (err as Error).message || 'Gemini service unavailable.';
      warning = `Live Gemini roadmap generation failed (${reason}). Loaded a structured sample roadmap for ${goal} with free resources.`;
      phases = buildSampleRoadmapFallback(goal, weeks);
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

  router.post('/ai/skill-gap', requireAuth, async (req: AuthedRequest, res) => {
    const { targetRole, skills } = req.body ?? {};
    const user = db.getUserById(req.userId!);
    if (!user) {
      res.status(404).json({ error: 'User not found.' });
      return;
    }

    const role = String(targetRole || user.workspace.profile.careerGoal).trim();
    const effectiveSkills =
      Array.isArray(skills) && skills.length > 0 ? skills : user.workspace.profile.skills;

    let skillGaps;
    let warning: string | undefined;

    try {
      skillGaps = await analyzeSkillGaps({
        targetRole: role,
        skills: effectiveSkills,
      });
    } catch (err) {
      const reason = (err as Error).message || 'Gemini service unavailable.';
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

  router.post('/ai/projects', requireAuth, async (req: AuthedRequest, res) => {
    const { careerGoal, focusTopic } = req.body ?? {};
    const user = db.getUserById(req.userId!);
    if (!user) {
      res.status(404).json({ error: 'User not found.' });
      return;
    }

    const goal = String(careerGoal || user.workspace.profile.careerGoal).trim();
    const topic = String(focusTopic || 'Production Full-Stack & AI Systems').trim();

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
      const reason = (err as Error).message || 'Gemini service unavailable.';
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

  router.post('/ai/resume-build', requireAuth, async (req: AuthedRequest, res) => {
    const { targetRole, highlightNote } = req.body ?? {};
    const user = db.getUserById(req.userId!);
    if (!user) {
      res.status(404).json({ error: 'User not found.' });
      return;
    }

    const goal = String(targetRole || user.workspace.profile.careerGoal).trim().slice(0, 100);
    const note = typeof highlightNote === 'string' ? highlightNote.trim().slice(0, 400) : undefined;

    let resume;
    let warning: string | undefined;

    try {
      resume = await generateTailoredResume({
        workspace: user.workspace,
        targetRole: goal,
        highlightNote: note,
      });
    } catch (err) {
      const reason = (err as Error).message || 'Gemini service unavailable.';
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

  router.post('/ai/resume-review', requireAuth, async (req: AuthedRequest, res) => {
    const { targetRole, resumeText } = req.body ?? {};
    if (typeof resumeText !== 'string' || resumeText.trim().length < 40) {
      res.status(400).json({ error: 'Provide at least 40 characters of resume text or upload a text resume file.' });
      return;
    }

    const role = String(targetRole || 'Software Engineering Intern').trim().slice(0, 100);
    const cleanText = resumeText.trim().slice(0, 6000);

    let review;
    let warning: string | undefined;

    try {
      review = await reviewResumeText({
        targetRole: role,
        resumeText: cleanText,
      });
    } catch (err) {
      const reason = (err as Error).message || 'Gemini service unavailable.';
      warning = `Live Gemini resume audit failed (${reason}). Showing labeled sample ATS feedback.`;
      review = buildSampleResumeReviewFallback(role, cleanText);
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

  router.post('/ai/interview-questions', requireAuth, async (req: AuthedRequest, res) => {
    const { targetRole, focusArea } = req.body ?? {};
    const role = String(targetRole || 'Full-Stack AI Engineer').trim().slice(0, 100);
    const focus = String(focusArea || 'Full-stack architecture, React, and problem solving').trim().slice(0, 200);

    let pack;
    let warning: string | undefined;

    try {
      pack = await generateInterviewQuestions({
        targetRole: role,
        focusArea: focus,
      });
    } catch (err) {
      const reason = (err as Error).message || 'Gemini service unavailable.';
      warning = `Live Gemini question generation failed (${reason}). Loaded labeled sample practice questions for ${role}.`;
      pack = buildSampleInterviewPackFallback(role, focus);
    }

    res.json({ pack, warning });
  });

  router.post('/ai/interview-evaluate', requireAuth, async (req: AuthedRequest, res) => {
    const { question, answer, targetRole } = req.body ?? {};
    if (typeof question !== 'string' || typeof answer !== 'string' || answer.trim().length < 20) {
      res.status(400).json({ error: 'Please write at least 20 characters for your interview answer.' });
      return;
    }

    const role = String(targetRole || 'Full-Stack AI Engineer').trim().slice(0, 100);
    const cleanAnswer = answer.trim().slice(0, 4000);

    let feedback;
    let warning: string | undefined;

    try {
      feedback = await evaluateInterviewAnswer({
        question: question.trim().slice(0, 600),
        answer: cleanAnswer,
        targetRole: role,
      });
    } catch (err) {
      const reason = (err as Error).message || 'Gemini service unavailable.';
      warning = `Live Gemini answer evaluation failed (${reason}). Showing labeled sample interview feedback.`;
      feedback = buildSampleInterviewFeedbackFallback(role, cleanAnswer);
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

  router.post('/ai/assistant', requireAuth, async (req: AuthedRequest, res) => {
    const { message } = req.body ?? {};
    if (typeof message !== 'string' || message.trim().length < 2) {
      res.status(400).json({ error: 'Please enter a message.' });
      return;
    }
    const user = db.getUserById(req.userId!);
    if (!user) {
      res.status(404).json({ error: 'User not found.' });
      return;
    }

    const cleanMessage = message.trim().slice(0, 1500);
    let result;
    let warning: string | undefined;

    try {
      result = await askCareerAssistant({
        workspace: user.workspace,
        message: cleanMessage,
      });
    } catch (err) {
      const reason = (err as Error).message || 'Gemini service unavailable.';
      warning = `Live Gemini mentor unavailable (${reason}). Generated a sample context-aware response from your workspace data.`;
      result = buildSampleAssistantFallback(user.workspace, cleanMessage);
    }

    const nowLabel = new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
    const workspace = db.updateWorkspace(req.userId!, (ws) => {
      ws.chatHistory = [
        ...ws.chatHistory,
        {
          id: `msg-${crypto.randomUUID()}`,
          role: 'user' as const,
          content: cleanMessage,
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
