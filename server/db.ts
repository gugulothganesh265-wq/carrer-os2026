import crypto from 'crypto';
import fs from 'fs';
import os from 'os';
import path from 'path';
import type {
  AchievementBadge,
  ActivityItem,
  DailyTask,
  HackathonItem,
  InternshipItem,
  ProjectRecommendation,
  RoadmapPhase,
  SkillGapItem,
  StudentWorkspace,
  UserProfile,
} from '../src/types.ts';

interface StoredUserRecord {
  id: string;
  email: string;
  passwordHash: string;
  isDemo: boolean;
  workspace: StudentWorkspace;
}

interface StoreFile {
  users: Record<string, StoredUserRecord>;
  emailToId: Record<string, string>;
}

const DEFAULT_DATA_DIR = process.env.CAREER_OS_DATA_DIR
  ? path.resolve(process.env.CAREER_OS_DATA_DIR)
  : path.resolve(process.cwd(), 'data');
const FALLBACK_DATA_DIR = path.join(os.tmpdir(), 'career-os-data');

function resolveWritableDataDir(): string {
  const candidates = process.env.CAREER_OS_DATA_DIR
    ? [DEFAULT_DATA_DIR, FALLBACK_DATA_DIR]
    : [DEFAULT_DATA_DIR, FALLBACK_DATA_DIR];
  for (const dir of candidates) {
    try {
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }
      fs.accessSync(dir, fs.constants.W_OK);
      return dir;
    } catch {
      // Try next directory
    }
  }
  return FALLBACK_DATA_DIR;
}

const DATA_DIR = resolveWritableDataDir();
const STORE_PATH = path.join(DATA_DIR, 'career-os-store.json');

const SESSION_SECRET =
  process.env.SESSION_SECRET && process.env.SESSION_SECRET.trim().length > 0
    ? process.env.SESSION_SECRET.trim()
    : crypto.randomBytes(32).toString('hex');

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  const derived = crypto.scryptSync(password, salt, 64);
  const storedBuf = Buffer.from(keyHex, 'hex');
  if (derived.length !== storedBuf.length) return false;
  return crypto.timingSafeEqual(derived, storedBuf);
}

export function createSessionToken(userId: string, email: string): string {
  const payload = Buffer.from(
    JSON.stringify({
      sub: userId,
      email,
      exp: Date.now() + 1000 * 60 * 60 * 24 * 7,
    })
  ).toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

export function verifySessionToken(token: string): { sub: string; email: string } | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payload, sig] = parts;
  const expectedSig = crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }
  try {
    const decoded = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as {
      sub: string;
      email: string;
      exp: number;
    };
    if (!decoded.sub || !decoded.exp || decoded.exp < Date.now()) {
      return null;
    }
    return { sub: decoded.sub, email: decoded.email };
  } catch {
    return null;
  }
}

export function buildSeedHackathons(): HackathonItem[] {
  return [
    {
      id: 'hack-1',
      title: 'TreeHacks AI Systems Track',
      organizer: 'Stanford ACM & Engineering',
      mode: 'Hybrid',
      location: 'Palo Alto, CA · Online Track',
      dateLabel: 'Jan 17–19, 2027',
      deadline: 'Dec 18, 2026',
      daysLeft: 15,
      prizePool: '$45,000 in grants & cloud credits',
      eligibility: 'Undergraduate & Graduate University Students (18+)',
      domain: 'AI/ML',
      themes: ['AI Agents', 'Developer Tools', 'EdTech'],
      matchScore: 94,
      registrationUrl: 'https://devpost.com/hackathons',
      sourceType: 'sample',
      bookmarked: true,
      applied: false,
    },
    {
      id: 'hack-2',
      title: 'Global Civic & Climate Data Sprint',
      organizer: 'OpenSource Collective',
      mode: 'Online',
      location: 'Remote Worldwide',
      dateLabel: 'Jan 24–26, 2027',
      deadline: 'Dec 22, 2026',
      daysLeft: 19,
      prizePool: '$18,000 + Mentorship',
      eligibility: 'Open to all students & solo/team builders globally',
      domain: 'Web/Full-Stack',
      themes: ['Full-Stack Web', 'Data Visualization', 'Sustainability'],
      matchScore: 88,
      registrationUrl: 'https://devpost.com/hackathons',
      sourceType: 'sample',
      bookmarked: false,
      applied: false,
    },
    {
      id: 'hack-3',
      title: 'FinTech Latency & Security Challenge',
      organizer: 'NextGen Builders Guild',
      mode: 'Online',
      location: 'Remote',
      dateLabel: 'Feb 07–09, 2027',
      deadline: 'Jan 05, 2027',
      daysLeft: 33,
      prizePool: '$25,000 + Fast-Track Interviews',
      eligibility: 'CS, Engineering & FinTech students (Teams of 1–4)',
      domain: 'FinTech',
      themes: ['Backend APIs', 'Security', 'TypeScript'],
      matchScore: 84,
      registrationUrl: 'https://mlh.io/seasons/2027/events',
      sourceType: 'sample',
      bookmarked: false,
      applied: false,
    },
    {
      id: 'hack-4',
      title: 'Campus Applied ML Buildathon',
      organizer: 'University AI Consortium',
      mode: 'Offline',
      location: 'San Jose, CA (On-site)',
      dateLabel: 'Feb 21–22, 2027',
      deadline: 'Jan 15, 2027',
      daysLeft: 43,
      prizePool: '$12,000 + Hardware Kits',
      eligibility: 'Enrolled college students with valid campus ID',
      domain: 'AI/ML',
      themes: ['Applied AI', 'RAG Systems', 'Product UX'],
      matchScore: 91,
      registrationUrl: 'https://mlh.io/seasons/2027/events',
      sourceType: 'sample',
      bookmarked: true,
      applied: false,
    },
    {
      id: 'hack-5',
      title: 'Open Innovation Campus HackDay',
      organizer: 'Pacific Student Builders',
      mode: 'Offline',
      location: 'Seattle, WA (On-site)',
      dateLabel: 'Mar 06–07, 2027',
      deadline: 'Feb 12, 2027',
      daysLeft: 71,
      prizePool: '$10,000 + Cloud Credits',
      eligibility: 'All undergraduate majors welcome (Beginner-friendly)',
      domain: 'Open Innovation',
      themes: ['Campus Tools', 'Accessibility', 'Mobile & Web'],
      matchScore: 82,
      registrationUrl: 'https://mlh.io/seasons/2027/events',
      sourceType: 'sample',
      bookmarked: false,
      applied: false,
    },
  ];
}

export function buildSeedInternships(): InternshipItem[] {
  return [
    {
      id: 'intern-1',
      role: 'Software Engineering Intern — AI Platform',
      company: 'Linearity Labs',
      location: 'San Francisco, CA',
      mode: 'Hybrid',
      stipend: '$52 / hr',
      eligibility: 'B.S./M.S. CS or related (Graduating 2027–2028)',
      domain: 'AI/ML',
      deadline: 'Dec 15, 2026',
      daysLeft: 12,
      requiredSkills: ['TypeScript', 'React', 'Node.js', 'REST APIs', 'SQL'],
      matchScore: 92,
      applyUrl: 'https://www.linkedin.com/jobs/',
      sourceType: 'sample',
      bookmarked: true,
      applied: false,
    },
    {
      id: 'intern-2',
      role: 'Full-Stack Product Engineering Intern',
      company: 'Verve Cloud Systems',
      location: 'Remote (US / Canada)',
      mode: 'Remote',
      stipend: '$46 / hr',
      eligibility: 'Enrolled Sophomore/Junior in CS, CE, or Software Eng.',
      domain: 'Full-Stack',
      deadline: 'Dec 21, 2026',
      daysLeft: 18,
      requiredSkills: ['React', 'Tailwind CSS', 'PostgreSQL', 'Docker'],
      matchScore: 89,
      applyUrl: 'https://www.linkedin.com/jobs/',
      sourceType: 'sample',
      bookmarked: false,
      applied: false,
    },
    {
      id: 'intern-3',
      role: 'Applied ML & Backend Intern',
      company: 'Northstar Analytics',
      location: 'Seattle, WA',
      mode: 'On-site',
      stipend: '$54 / hr',
      eligibility: 'Junior/Senior CS or Data Science students (On-site 12 wks)',
      domain: 'Backend',
      deadline: 'Dec 28, 2026',
      daysLeft: 25,
      requiredSkills: ['Python', 'LLM Evaluation', 'Vector Search', 'FastAPI'],
      matchScore: 81,
      applyUrl: 'https://www.linkedin.com/jobs/',
      sourceType: 'sample',
      bookmarked: false,
      applied: false,
    },
    {
      id: 'intern-4',
      role: 'Developer Experience Engineering Intern',
      company: 'Kestrel DevTools',
      location: 'New York, NY',
      mode: 'Hybrid',
      stipend: '$48 / hr',
      eligibility: 'B.S./B.Tech CS students with open-source or CLI projects',
      domain: 'Developer Tools',
      deadline: 'Jan 10, 2027',
      daysLeft: 38,
      requiredSkills: ['TypeScript', 'CLI Tooling', 'Testing', 'Documentation'],
      matchScore: 86,
      applyUrl: 'https://www.linkedin.com/jobs/',
      sourceType: 'sample',
      bookmarked: true,
      applied: false,
    },
    {
      id: 'intern-5',
      role: 'Frontend Platform Intern',
      company: 'Harborline Financial Tech',
      location: 'Austin, TX (On-site)',
      mode: 'On-site',
      stipend: '$45 / hr',
      eligibility: 'Undergraduate CS/Design-Tech students graduating 2027+',
      domain: 'Full-Stack',
      deadline: 'Jan 18, 2027',
      daysLeft: 46,
      requiredSkills: ['React', 'TypeScript', 'Tailwind CSS', 'Accessibility'],
      matchScore: 88,
      applyUrl: 'https://www.linkedin.com/jobs/',
      sourceType: 'sample',
      bookmarked: false,
      applied: false,
    },
  ];
}

export function computeInternshipMatchScores(
  internships: InternshipItem[],
  profile: UserProfile
): InternshipItem[] {
  const userSkills = profile.skills.map((s) => s.name.toLowerCase());
  const goalWords = profile.careerGoal
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length > 2);

  return internships.map((item) => {
    const matchedSkills = item.requiredSkills.filter((req) => {
      const r = req.toLowerCase();
      return userSkills.some((us) => us.includes(r) || r.includes(us) || r.split(' ').some((tok) => tok.length > 2 && us.includes(tok)));
    }).length;
    const skillRatio = item.requiredSkills.length > 0 ? matchedSkills / item.requiredSkills.length : 0.5;
    const goalText = `${item.role} ${item.domain}`.toLowerCase();
    const goalBoost = goalWords.some((gw) => goalText.includes(gw)) ? 12 : 4;
    const computed = Math.min(97, Math.max(64, Math.round(62 + skillRatio * 24 + goalBoost)));
    return {
      ...item,
      matchScore: computed,
    };
  });
}

export function buildSeedRoadmap(goal: string): RoadmapPhase[] {
  return [
    {
      id: 'phase-1',
      phaseNumber: 1,
      level: 'Beginner',
      title: 'Core Programming, Type-Safe APIs & Data Foundations',
      duration: 'Weeks 1–3',
      focusSummary: `Establish production programming fundamentals, REST API design, and SQL modeling tailored for ${goal}.`,
      recommendedLanguages: ['TypeScript', 'SQL', 'HTML/CSS'],
      technicalSkills: ['Strict TypeScript', 'RESTful APIs', 'Relational Schema Design', 'Git Workflows'],
      milestones: [
        {
          id: 'ms-1',
          title: 'Master strict TypeScript types, generics, and schema validation',
          resource: 'TypeScript Official Handbook (Free)',
          freeResourceUrl: 'https://www.typescriptlang.org/docs/handbook/intro.html',
          completed: true,
          estimatedHours: 6,
        },
        {
          id: 'ms-2',
          title: 'Build an authenticated Express + SQL persistence service',
          resource: 'Full Stack Open — Node.js & Express (Free)',
          freeResourceUrl: 'https://fullstackopen.com/en/part3',
          completed: true,
          estimatedHours: 8,
        },
        {
          id: 'ms-3',
          title: 'Write integration tests for critical auth and data routes',
          resource: 'Vitest Official Getting Started Guide (Free)',
          freeResourceUrl: 'https://vitest.dev/guide/',
          completed: false,
          estimatedHours: 5,
        },
      ],
    },
    {
      id: 'phase-2',
      phaseNumber: 2,
      level: 'Intermediate',
      title: 'Applied AI Workflows, Frontend State & Structured Outputs',
      duration: 'Weeks 4–6',
      focusSummary: 'Connect React state management with server-side AI pipelines, schema enforcement, and error recovery.',
      recommendedLanguages: ['TypeScript', 'Python (Scripting)', 'JSON Schema'],
      technicalSkills: ['React Hooks & Routing', 'Structured LLM Outputs', 'Server-Sent Events', 'Prompt Evaluation'],
      milestones: [
        {
          id: 'ms-4',
          title: 'Implement structured JSON generation with strict response schemas',
          resource: 'Google AI for Developers — Structured Output Docs (Free)',
          freeResourceUrl: 'https://ai.google.dev/gemini-api/docs/structured-output',
          completed: true,
          estimatedHours: 5,
        },
        {
          id: 'ms-5',
          title: 'Add latency-aware streaming responses and graceful error states',
          resource: 'MDN Web Docs — Server-Sent Events (Free)',
          freeResourceUrl: 'https://developer.mozilla.org/en-US/docs/Web/API/Server-sent_events',
          completed: false,
          estimatedHours: 6,
        },
        {
          id: 'ms-6',
          title: 'Design prompt evaluation benchmarks for factual consistency',
          resource: 'DeepLearning.AI Short Courses (Free Audit)',
          freeResourceUrl: 'https://www.deeplearning.ai/short-courses/',
          completed: false,
          estimatedHours: 7,
        },
      ],
    },
    {
      id: 'phase-3',
      phaseNumber: 3,
      level: 'Advanced',
      title: 'System Design, Production Deployment & Interview Readiness',
      duration: 'Weeks 7–9',
      focusSummary: 'Architect scalable caching, ship one flagship full-stack project, and drill technical interviews.',
      recommendedLanguages: ['TypeScript', 'Bash / Dockerfiles', 'SQL'],
      technicalSkills: ['Caching & Rate Limiting', 'Containerization', 'System Design', 'Behavioral STAR Storytelling'],
      milestones: [
        {
          id: 'ms-7',
          title: 'Deploy flagship portfolio project with architecture diagram & metrics',
          resource: 'Roadmap.sh System Design & Deployment Guides (Free)',
          freeResourceUrl: 'https://roadmap.sh/system-design',
          completed: false,
          estimatedHours: 10,
        },
        {
          id: 'ms-8',
          title: 'Study caching, load balancing, and API rate-limiting patterns',
          resource: 'System Design Primer on GitHub (Free)',
          freeResourceUrl: 'https://github.com/donnemartin/system-design-primer',
          completed: false,
          estimatedHours: 6,
        },
        {
          id: 'ms-9',
          title: 'Complete 4 timed technical + behavioral mock interviews',
          resource: 'Tech Interview Handbook (Free)',
          freeResourceUrl: 'https://www.techinterviewhandbook.org/',
          completed: false,
          estimatedHours: 6,
        },
      ],
    },
  ];
}

function buildSeedSkillGaps(): SkillGapItem[] {
  return [
    {
      skill: 'System Design & Caching',
      category: 'Backend Architecture',
      currentLevel: 48,
      targetLevel: 80,
      priority: 'High',
      missing: false,
      learningOrder: 1,
      estimatedWeeks: 3,
      actionTip: 'Design a rate-limited API gateway with Redis read-through caching and write down trade-offs.',
    },
    {
      skill: 'Automated Testing (E2E & API)',
      category: 'Quality Engineering',
      currentLevel: 32,
      targetLevel: 80,
      priority: 'High',
      missing: true,
      learningOrder: 2,
      estimatedWeeks: 2,
      actionTip: 'Add Vitest route coverage and Playwright smoke tests to your top portfolio repository.',
    },
    {
      skill: 'Containerization & CI/CD (Docker)',
      category: 'Deployment',
      currentLevel: 25,
      targetLevel: 75,
      priority: 'High',
      missing: true,
      learningOrder: 3,
      estimatedWeeks: 2,
      actionTip: 'Containerize your Express + React app with a multi-stage Dockerfile and automated test workflow.',
    },
    {
      skill: 'Applied LLM Evaluation',
      category: 'AI Engineering',
      currentLevel: 62,
      targetLevel: 85,
      priority: 'Medium',
      missing: false,
      learningOrder: 4,
      estimatedWeeks: 2,
      actionTip: 'Build a 25-case golden dataset to measure schema adherence and latency across prompts.',
    },
    {
      skill: 'SQL Query Optimization',
      category: 'Data Layer',
      currentLevel: 66,
      targetLevel: 84,
      priority: 'Medium',
      missing: false,
      learningOrder: 5,
      estimatedWeeks: 2,
      actionTip: 'Practice EXPLAIN ANALYZE indexing exercises on multi-table joins.',
    },
    {
      skill: 'React State & Accessibility',
      category: 'Frontend Systems',
      currentLevel: 78,
      targetLevel: 88,
      priority: 'Low',
      missing: false,
      learningOrder: 6,
      estimatedWeeks: 1,
      actionTip: 'Audit keyboard navigation and screen-reader labels across interactive forms.',
    },
  ];
}

function buildSeedProjects(goal: string): ProjectRecommendation[] {
  return [
    {
      id: 'proj-3',
      title: 'Campus Internship & Hackathon Deadline Radar',
      difficulty: 'Beginner',
      duration: '1–2 weeks',
      summary: 'A personalized opportunity tracker matching student skill matrices with upcoming engineering roles and hackathons.',
      techStack: ['TypeScript', 'Tailwind CSS', 'Node.js', 'SQLite'],
      resumeImpact: 'Built deterministic skill-matching scoring and automated deadline reminders for 150+ student peers.',
      deliverables: ['Skill matching engine', 'Filterable opportunity board', 'Calendar export'],
      implementationSteps: [
        'Define relational schema for internships, hackathons, and student skill tags.',
        'Implement a deterministic overlap scorer comparing user skills to listing requirements.',
        'Build a filterable React board with Remote/Hybrid tabs and countdown indicators.',
        'Add ICS calendar export and persist bookmarked opportunities in the backend.',
      ],
      status: 'completed',
      saved: true,
    },
    {
      id: 'proj-1',
      title: 'Real-Time Code Review & Architecture Rubric Engine',
      difficulty: 'Intermediate',
      duration: '2–3 weeks',
      summary: `An automated pull-request analyzer tailored for ${goal} candidates that flags N+1 queries, missing auth checks, and schema drift.`,
      techStack: ['TypeScript', 'React', 'Express', 'PostgreSQL', 'Gemini API'],
      resumeImpact: 'Cut simulated PR review turnaround by 42% across 30+ test repositories using structured rule checks.',
      deliverables: ['GitHub webhook receiver', 'Diff parser & rule runner', 'Readiness report dashboard'],
      implementationSteps: [
        'Set up an Express webhook endpoint validating incoming PR payload signatures.',
        'Parse unified git diffs into changed file hunks and route them through static checks.',
        'Send hunk summaries to a server-side Gemini structured JSON rubric evaluator.',
        'Render prioritized findings with severity, line references, and fix suggestions in React.',
      ],
      status: 'in_progress',
      saved: true,
    },
    {
      id: 'proj-2',
      title: 'Distributed Study & Mock Interview Telemetry Hub',
      difficulty: 'Advanced',
      duration: '3–4 weeks',
      summary: 'A low-latency practice platform tracking algorithmic problem speed, hint dependency, and spaced-repetition mastery.',
      techStack: ['React', 'Recharts', 'Node.js', 'Redis', 'Docker'],
      resumeImpact: 'Engineered sub-80ms analytics aggregation over 12,000+ practice events with clean modular caching.',
      deliverables: ['Spaced repetition scheduler', 'Recharts mastery breakdown', 'Containerized deployment'],
      implementationSteps: [
        'Model timed problem attempts, hint counts, and SM-2 spaced-repetition intervals.',
        'Implement Redis read-through caching for per-user mastery rollups.',
        'Build interactive Recharts trend and category radar views with sub-second filters.',
        'Package backend, worker, and frontend using Docker Compose with healthchecks.',
      ],
      status: 'not_started',
      saved: false,
    },
  ];
}

function buildSeedAchievements(): AchievementBadge[] {
  return [
    {
      id: 'ach-1',
      title: 'Clarity Initiated',
      description: 'Completed your baseline Career Assessment and set a primary role target.',
      earned: true,
      earnedDate: 'Nov 28, 2026',
      category: 'Onboarding',
    },
    {
      id: 'ach-2',
      title: '7-Day Momentum',
      description: 'Logged focused learning tasks across 7 consecutive days.',
      earned: true,
      earnedDate: 'Dec 02, 2026',
      category: 'Consistency',
    },
    {
      id: 'ach-3',
      title: 'Roadmap Builder',
      description: 'Completed 3+ foundational milestones on your Learning Roadmap.',
      earned: true,
      earnedDate: 'Dec 03, 2026',
      category: 'Execution',
    },
    {
      id: 'ach-4',
      title: 'Arena Ready',
      description: 'Bookmarked or applied to your first hackathon and internship.',
      earned: false,
      category: 'Opportunities',
    },
    {
      id: 'ach-5',
      title: 'Interview Sharp',
      description: 'Scored 80+ on an AI mock interview evaluation.',
      earned: false,
      category: 'Career Prep',
    },
    {
      id: 'ach-6',
      title: 'Portfolio Shipper',
      description: 'Marked a tailored portfolio project as completed.',
      earned: true,
      earnedDate: 'Dec 03, 2026',
      category: 'Portfolio',
    },
  ];
}

function buildSeedTasks(): DailyTask[] {
  return [
    {
      id: 'task-1',
      title: 'Complete 2 system design flash drills (Caching & Rate Limiting)',
      category: 'Architecture',
      estimatedMinutes: 30,
      completed: true,
      dueLabel: 'Today · 10:00 AM',
    },
    {
      id: 'task-2',
      title: 'Submit TreeHacks AI Systems team outline before Dec 18 cutoff',
      category: 'Hackathon',
      estimatedMinutes: 25,
      completed: false,
      dueLabel: 'Today · 5:00 PM',
    },
    {
      id: 'task-3',
      title: 'Refactor portfolio API route tests with Vitest assertions',
      category: 'Roadmap',
      estimatedMinutes: 45,
      completed: false,
      dueLabel: 'Today · 8:00 PM',
    },
    {
      id: 'task-4',
      title: 'Tailor 2 impact bullets for Linearity Labs intern application',
      category: 'Resume Prep',
      estimatedMinutes: 20,
      completed: false,
      dueLabel: 'Tomorrow',
    },
  ];
}

function buildSeedActivities(): ActivityItem[] {
  return [
    {
      id: 'act-1',
      title: 'Completed Roadmap Milestone',
      detail: 'Implemented structured JSON generation with strict response schemas',
      timestamp: '2 hours ago',
      type: 'roadmap',
    },
    {
      id: 'act-2',
      title: 'Bookmarked Internship',
      detail: 'Software Engineering Intern — AI Platform at Linearity Labs',
      timestamp: 'Yesterday',
      type: 'opportunity',
    },
    {
      id: 'act-3',
      title: 'Skill Readiness Updated',
      detail: 'Career Readiness Score rose from 70 to 74 (+4 pts)',
      timestamp: '2 days ago',
      type: 'assessment',
    },
    {
      id: 'act-4',
      title: 'Daily Task Logged',
      detail: 'Completed system design caching drills (30m)',
      timestamp: 'Today',
      type: 'task',
    },
  ];
}

export function createInitialWorkspace(profileInput: {
  id: string;
  name: string;
  email: string;
  university?: string;
  major?: string;
  graduationYear?: string;
  careerGoal?: string;
  experienceLevel?: string;
  isDemo?: boolean;
}): StudentWorkspace {
  const goal = profileInput.careerGoal || 'Full-Stack AI Engineer';
  const profile: UserProfile = {
    id: profileInput.id,
    name: profileInput.name,
    email: profileInput.email,
    university: profileInput.university || 'State Institute of Technology',
    major: profileInput.major || 'B.S. Computer Science',
    graduationYear: profileInput.graduationYear || '2027',
    careerGoal: goal,
    experienceLevel: profileInput.experienceLevel || 'Junior · Intermediate',
    bio: 'Building reliable full-stack applications and applied AI systems while preparing for 2027 engineering internships.',
    avatarUrl: '/src/assets/images/avatar_demo_student_1796305131245.jpg',
    skills: [
      { name: 'TypeScript', level: 82, category: 'Languages' },
      { name: 'React & Tailwind', level: 80, category: 'Frontend' },
      { name: 'Node.js & Express', level: 74, category: 'Backend' },
      { name: 'SQL & Data Modeling', level: 66, category: 'Databases' },
      { name: 'Applied LLM APIs', level: 64, category: 'AI Systems' },
      { name: 'System Design', level: 48, category: 'Architecture' },
    ],
    interests: ['AI Developer Tools', 'Distributed Backends', 'Hackathons', 'Product Engineering'],
    readinessScore: 74,
    learningProgress: 38,
    streakDays: 7,
    isDemo: profileInput.isDemo,
    createdAt: new Date().toISOString(),
  };

  return {
    profile,
    tasks: buildSeedTasks(),
    weeklyProgress: [
      { day: 'Mon', hours: 2.2, tasksCompleted: 3, readinessDelta: 1 },
      { day: 'Tue', hours: 1.8, tasksCompleted: 2, readinessDelta: 0 },
      { day: 'Wed', hours: 3.1, tasksCompleted: 4, readinessDelta: 2 },
      { day: 'Thu', hours: 2.5, tasksCompleted: 3, readinessDelta: 1 },
      { day: 'Fri', hours: 3.4, tasksCompleted: 4, readinessDelta: 1 },
      { day: 'Sat', hours: 4.0, tasksCompleted: 5, readinessDelta: 2 },
      { day: 'Sun', hours: 2.1, tasksCompleted: 2, readinessDelta: 1 },
    ],
    roadmap: buildSeedRoadmap(goal),
    skillGaps: buildSeedSkillGaps(),
    projects: buildSeedProjects(goal),
    hackathons: buildSeedHackathons(),
    internships: buildSeedInternships(),
    achievements: buildSeedAchievements(),
    activities: buildSeedActivities(),
    lastAssessment: {
      identifiedInterests: ['AI Developer Tools', 'Full-Stack Web Systems', 'Rapid Product Prototyping'],
      identifiedCoreSkills: ['TypeScript', 'React & Tailwind', 'Node.js & Express', 'SQL Modeling'],
      recommendedRoles: [
        {
          role: 'Full-Stack AI Engineer',
          fitScore: 91,
          rationale: 'Strong React/TypeScript foundation paired with growing Node.js and structured LLM integration skills.',
          salaryBand: '$115k–$150k entry / $45–$58/hr intern',
          keySkills: ['TypeScript', 'React', 'Node.js', 'LLM APIs', 'SQL'],
          demandOutlook: 'High Growth · +24% YoY',
          timeToJobReady: '6–8 weeks',
          learningDifficulty: 'Moderate',
        },
        {
          role: 'Product Software Engineer',
          fitScore: 86,
          rationale: 'High UI craft and end-to-end ownership across frontend and REST APIs.',
          salaryBand: '$110k–$142k entry / $42–$54/hr intern',
          keySkills: ['React', 'TypeScript', 'API Design', 'Accessibility', 'Testing'],
          demandOutlook: 'Steady Demand · +16% YoY',
          timeToJobReady: '5–7 weeks',
          learningDifficulty: 'Accessible',
        },
        {
          role: 'Backend Platform Engineer',
          fitScore: 78,
          rationale: 'Solid API fundamentals; boosting system design and SQL indexing unlocks top-tier readiness.',
          salaryBand: '$118k–$152k entry / $46–$56/hr intern',
          keySkills: ['Node.js / Go', 'PostgreSQL', 'Redis Caching', 'System Design', 'Docker'],
          demandOutlook: 'Strong Demand · +19% YoY',
          timeToJobReady: '9–12 weeks',
          learningDifficulty: 'Steep',
        },
      ],
      strengths: [
        'End-to-end TypeScript & React component architecture',
        'Rapid prototyping across hackathons and full-stack coursework',
        'Consistent 7-day execution cadence on daily tasks',
      ],
      focusAreas: [
        'System design patterns (caching, queues, rate limiting)',
        'Automated API & E2E testing discipline',
        'Quantifying engineering outcomes on resume bullets',
      ],
      readinessScore: 74,
      summary:
        'You have moved well past baseline syntax and already ship cohesive full-stack features. Closing your system design and testing gaps over the next 6 weeks puts you in strong contention for selective summer AI engineering internships.',
      generatedAt: 'Dec 01, 2026',
    },
    lastGeneratedResume: null,
    chatHistory: [
      {
        id: 'chat-welcome',
        role: 'assistant',
        content:
          'Welcome back to Career OS. Your readiness score is currently 74/100 for Full-Stack AI Engineer, and Linearity Labs closes in 12 days. Ask me to prioritize your week, critique a project idea, or drill an interview topic.',
        timestamp: 'Just now',
        nextBestActions: [
          {
            title: 'Close high-priority System Design & Testing gaps',
            reason: 'Boosts technical readiness before upcoming internship interviews.',
            targetRoute: 'skill-gap',
            actionLabel: 'Open Skill Gap Analyzer',
          },
          {
            title: 'Build ATS resume & run a mock interview drill',
            reason: 'Linearity Labs application closes in 12 days.',
            targetRoute: 'resume-interview',
            actionLabel: 'Open Resume & Interview Prep',
          },
        ],
      },
    ],
  };
}

class LocalCareerStore {
  private data: StoreFile;

  constructor() {
    this.data = this.load();
    this.ensureDemoUser();
  }

  private load(): StoreFile {
    try {
      if (!fs.existsSync(DATA_DIR)) {
        fs.mkdirSync(DATA_DIR, { recursive: true });
      }
      if (fs.existsSync(STORE_PATH)) {
        const raw = fs.readFileSync(STORE_PATH, 'utf8');
        const parsed = JSON.parse(raw) as StoreFile;
        if (parsed && parsed.users && parsed.emailToId) {
          return parsed;
        }
      }
    } catch {
      // Initialize fresh store if corrupt or missing
    }
    return { users: {}, emailToId: {} };
  }

  private save(): void {
    try {
      if (!fs.existsSync(DATA_DIR)) {
        fs.mkdirSync(DATA_DIR, { recursive: true });
      }
      const tmpPath = `${STORE_PATH}.tmp`;
      fs.writeFileSync(tmpPath, JSON.stringify(this.data, null, 2), 'utf8');
      fs.renameSync(tmpPath, STORE_PATH);
    } catch (err) {
      console.warn('Warning: could not persist Career OS store to disk, continuing in memory:', (err as Error).message);
    }
  }

  private ensureDemoUser(): void {
    const demoId = 'demo-student-01';
    const demoEmail = 'ananya.sharma@demo.careeros.edu';
    if (!this.data.users[demoId]) {
      const workspace = createInitialWorkspace({
        id: demoId,
        name: 'Ananya Sharma',
        email: demoEmail,
        university: 'Pacific Tech University',
        major: 'B.S. Computer Science & AI',
        graduationYear: '2027',
        careerGoal: 'Full-Stack AI Engineer',
        experienceLevel: 'Junior · 2 Hackathons Shipped',
        isDemo: true,
      });
      this.data.users[demoId] = {
        id: demoId,
        email: demoEmail,
        passwordHash: hashPassword(crypto.randomBytes(24).toString('hex')),
        isDemo: true,
        workspace,
      };
      this.data.emailToId[demoEmail] = demoId;
      this.save();
    } else {
      const ws = this.data.users[demoId].workspace;
      if (ws.roadmap.some((p) => !p.level || !p.recommendedLanguages)) {
        ws.roadmap = buildSeedRoadmap(ws.profile.careerGoal);
        this.save();
      }
      if (ws.lastAssessment && !ws.lastAssessment.identifiedInterests) {
        const fresh = createInitialWorkspace({
          id: demoId,
          name: ws.profile.name,
          email: ws.profile.email,
          careerGoal: ws.profile.careerGoal,
          isDemo: true,
        });
        ws.lastAssessment = fresh.lastAssessment;
        this.save();
      }
      if (ws.projects.some((p) => !p.status || !Array.isArray(p.implementationSteps))) {
        ws.projects = buildSeedProjects(ws.profile.careerGoal);
        this.save();
      }
      if (!ws.achievements.some((a) => a.id === 'ach-6')) {
        ws.achievements.push({
          id: 'ach-6',
          title: 'Portfolio Shipper',
          description: 'Marked a tailored portfolio project as completed.',
          earned: ws.projects.some((p) => p.status === 'completed'),
          earnedDate: ws.projects.some((p) => p.status === 'completed') ? 'Today' : undefined,
          category: 'Portfolio',
        });
        this.save();
      }
      if (ws.chatHistory.length > 0 && ws.chatHistory[0].id === 'chat-welcome' && !ws.chatHistory[0].nextBestActions) {
        ws.chatHistory[0].nextBestActions = [
          {
            title: 'Close high-priority System Design & Testing gaps',
            reason: 'Boosts technical readiness before upcoming internship interviews.',
            targetRoute: 'skill-gap',
            actionLabel: 'Open Skill Gap Analyzer',
          },
          {
            title: 'Build ATS resume & run a mock interview drill',
            reason: 'Linearity Labs application closes in 12 days.',
            targetRoute: 'resume-interview',
            actionLabel: 'Open Resume & Interview Prep',
          },
        ];
        this.save();
      }
      if (ws.hackathons.some((h) => !h.eligibility || !h.domain || !h.sourceType)) {
        const prevMap = new Map(ws.hackathons.map((h) => [h.id, h]));
        ws.hackathons = buildSeedHackathons().map((h) => {
          const old = prevMap.get(h.id);
          return old ? { ...h, bookmarked: old.bookmarked, applied: old.applied } : h;
        });
        this.save();
      }
      if (ws.internships.some((i) => !i.eligibility || !i.domain || !i.sourceType)) {
        const prevMap = new Map(ws.internships.map((i) => [i.id, i]));
        ws.internships = computeInternshipMatchScores(
          buildSeedInternships().map((i) => {
            const old = prevMap.get(i.id);
            return old ? { ...i, bookmarked: old.bookmarked, applied: old.applied } : i;
          }),
          ws.profile
        );
        this.save();
      }
    }
  }

  public getDemoUser(): StoredUserRecord {
    this.ensureDemoUser();
    return this.data.users['demo-student-01'];
  }

  public getUserById(id: string): StoredUserRecord | null {
    return this.data.users[id] || null;
  }

  public getUserByEmail(email: string): StoredUserRecord | null {
    const normalized = email.trim().toLowerCase();
    const id = this.data.emailToId[normalized];
    return id ? this.data.users[id] || null : null;
  }

  public createUser(input: {
    name: string;
    email: string;
    password: string;
    university?: string;
    major?: string;
    graduationYear?: string;
    careerGoal?: string;
  }): StoredUserRecord {
    const normalizedEmail = input.email.trim().toLowerCase();
    if (this.data.emailToId[normalizedEmail]) {
      throw new Error('EMAIL_EXISTS');
    }
    const id = `usr-${crypto.randomUUID()}`;
    const workspace = createInitialWorkspace({
      id,
      name: input.name.trim(),
      email: normalizedEmail,
      university: input.university,
      major: input.major,
      graduationYear: input.graduationYear,
      careerGoal: input.careerGoal,
      isDemo: false,
    });
    const record: StoredUserRecord = {
      id,
      email: normalizedEmail,
      passwordHash: hashPassword(input.password),
      isDemo: false,
      workspace,
    };
    this.data.users[id] = record;
    this.data.emailToId[normalizedEmail] = id;
    this.save();
    return record;
  }

  public updateWorkspace(userId: string, updater: (ws: StudentWorkspace) => StudentWorkspace): StudentWorkspace {
    const user = this.data.users[userId];
    if (!user) {
      throw new Error('USER_NOT_FOUND');
    }
    user.workspace = updater(user.workspace);
    this.recomputeMetrics(user.workspace);
    this.save();
    return user.workspace;
  }

  private recomputeMetrics(ws: StudentWorkspace): void {
    const allMilestones = ws.roadmap.flatMap((p) => p.milestones);
    const completedMilestones = allMilestones.filter((m) => m.completed).length;
    const roadmapPct = allMilestones.length > 0 ? Math.round((completedMilestones / allMilestones.length) * 100) : 0;
    ws.profile.learningProgress = roadmapPct;

    const avgSkill =
      ws.profile.skills.length > 0
        ? ws.profile.skills.reduce((sum, s) => sum + s.level, 0) / ws.profile.skills.length
        : 50;
    const completedTasks = ws.tasks.filter((t) => t.completed).length;
    const taskBonus = Math.min(8, completedTasks * 2);
    const completedProjects = ws.projects.filter((p) => p.status === 'completed').length;
    const inProgressProjects = ws.projects.filter((p) => p.status === 'in_progress').length;
    const projectBonus = Math.min(12, completedProjects * 4 + inProgressProjects * 2);
    const appliedInternships = ws.internships.filter((i) => i.applied).length;
    const appliedHackathons = ws.hackathons.filter((h) => h.applied).length;
    const savedCount =
      ws.internships.filter((i) => i.bookmarked).length + ws.hackathons.filter((h) => h.bookmarked).length;
    const opportunityBonus = Math.min(6, appliedInternships * 2 + appliedHackathons * 2 + (savedCount > 0 ? 1 : 0));

    const computedScore = Math.min(
      99,
      Math.max(35, Math.round(avgSkill * 0.5 + roadmapPct * 0.3 + taskBonus + projectBonus + opportunityBonus))
    );
    ws.profile.readinessScore = computedScore;
  }
}

export const db = new LocalCareerStore();
