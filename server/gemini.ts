import { GoogleGenAI, Type } from '@google/genai';
import type {
  AppRoute,
  AssessmentResult,
  GeneratedResume,
  InterviewFeedback,
  InterviewQuestionPack,
  NextBestActionItem,
  ProjectRecommendation,
  ResumeReviewResult,
  RoadmapPhase,
  SkillGapItem,
  StudentWorkspace,
} from '../src/types';

function getClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey.trim() === '' || apiKey === 'MY_GEMINI_API_KEY') {
    const err = new Error('GEMINI_API_KEY is not configured on the server. Add your key in Settings > Secrets.');
    (err as Error & { statusCode?: number }).statusCode = 503;
    throw err;
  }
  return new GoogleGenAI({
    apiKey: apiKey.trim(),
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

const MODEL = 'gemini-4-hydrogen';

function sanitizeHttpUrl(url?: string): string | undefined {
  if (!url || typeof url !== 'string') return undefined;
  try {
    const parsed = new URL(url.trim());
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return undefined;
  } catch {
    return undefined;
  }
}

export interface CareerAssessmentInput {
  interests: string[];
  strengths: string[];
  weaknesses: string[];
  educationLevel: string;
  branch: string;
  careerGoals: string;
  preferredWorkStyle: string;
  currentSkills: string[];
}

export async function runCareerAssessment(input: CareerAssessmentInput): Promise<AssessmentResult> {
  const ai = getClient();
  const prompt = `Analyze this student's multi-step career assessment and provide realistic, concrete recommendations.
Education Level: ${input.educationLevel}
Branch / Major: ${input.branch}
Stated Career Goals: ${input.careerGoals}
Interests: ${input.interests.join(', ')}
Self-Reported Strengths: ${input.strengths.join(', ')}
Self-Reported Weaknesses / Growth Areas: ${input.weaknesses.join(', ')}
Current Skills: ${input.currentSkills.join(', ')}
Work Style Preference: ${input.preferredWorkStyle}

Return:
- identifiedInterests: 3–5 concise synthesized interest themes
- identifiedCoreSkills: 4–6 core technical or transferable skills extracted from their profile
- recommendedRoles: 3 distinct career paths with fitScore (65–96), rationale, salaryBand, keySkills (4–5 items), demandOutlook (e.g. "High Growth · +22% YoY"), timeToJobReady (e.g. "6–8 weeks"), and learningDifficulty ("Accessible" | "Moderate" | "Steep")
- strengths: 3 concrete strengths
- focusAreas: 3 high-leverage improvements addressing their weaknesses
- readinessScore: integer 40–95
- summary: crisp 2–3 sentence personalized diagnosis.`;

  const response = await ai.models.generateContent({
    model: MODEL,
    contents: prompt,
    config: {
      systemInstruction:
        'You are a pragmatic senior engineering career advisor for university students. Avoid buzzwords and give concrete, actionable guidance.',
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          identifiedInterests: { type: Type.ARRAY, items: { type: Type.STRING } },
          identifiedCoreSkills: { type: Type.ARRAY, items: { type: Type.STRING } },
          recommendedRoles: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                role: { type: Type.STRING },
                fitScore: { type: Type.INTEGER },
                rationale: { type: Type.STRING },
                salaryBand: { type: Type.STRING },
                keySkills: { type: Type.ARRAY, items: { type: Type.STRING } },
                demandOutlook: { type: Type.STRING },
                timeToJobReady: { type: Type.STRING },
                learningDifficulty: { type: Type.STRING },
              },
              required: [
                'role',
                'fitScore',
                'rationale',
                'salaryBand',
                'keySkills',
                'demandOutlook',
                'timeToJobReady',
                'learningDifficulty',
              ],
            },
          },
          strengths: { type: Type.ARRAY, items: { type: Type.STRING } },
          focusAreas: { type: Type.ARRAY, items: { type: Type.STRING } },
          readinessScore: { type: Type.INTEGER },
          summary: { type: Type.STRING },
        },
        required: [
          'identifiedInterests',
          'identifiedCoreSkills',
          'recommendedRoles',
          'strengths',
          'focusAreas',
          'readinessScore',
          'summary',
        ],
      },
    },
  });

  const parsed = JSON.parse((response.text ?? '{}').trim()) as Omit<AssessmentResult, 'generatedAt'>;
  return {
    ...parsed,
    recommendedRoles: (parsed.recommendedRoles || []).map((r) => ({
      ...r,
      learningDifficulty:
        r.learningDifficulty === 'Accessible' || r.learningDifficulty === 'Steep'
          ? r.learningDifficulty
          : 'Moderate',
    })),
    generatedAt: new Date().toLocaleDateString('en-US', { month: 'short', day: '2-digit', year: 'numeric' }),
    isSampleFallback: false,
  };
}

export function buildSampleAssessmentFallback(input: CareerAssessmentInput, reason: string): AssessmentResult {
  const primaryGoal = input.careerGoals.trim() || 'Full-Stack AI Engineer';
  const branchText = `${input.educationLevel} in ${input.branch}`.trim();
  return {
    identifiedInterests: input.interests.slice(0, 4),
    identifiedCoreSkills: (input.currentSkills.length > 0 ? input.currentSkills : input.strengths).slice(0, 5),
    recommendedRoles: [
      {
        role: primaryGoal,
        fitScore: 90,
        rationale: `Strong alignment with your ${branchText} background and stated focus on ${input.interests.slice(0, 2).join(' and ') || 'software engineering'}.`,
        salaryBand: '$112k–$148k entry / $44–$56/hr intern',
        keySkills: ['TypeScript', 'Python', 'REST APIs', 'SQL', 'System Design'],
        demandOutlook: 'High Growth · +22% YoY',
        timeToJobReady: '8–10 weeks',
        learningDifficulty: 'Moderate',
      },
      {
        role: 'Product Software Engineer',
        fitScore: 84,
        rationale: `Matches your preference for ${input.preferredWorkStyle} and leverages ${input.strengths[0] || 'rapid full-stack prototyping'}.`,
        salaryBand: '$108k–$140k entry / $40–$52/hr intern',
        keySkills: ['React', 'TypeScript', 'API Integration', 'Testing', 'UI Systems'],
        demandOutlook: 'Steady Demand · +16% YoY',
        timeToJobReady: '6–8 weeks',
        learningDifficulty: 'Accessible',
      },
      {
        role: 'Backend & Data Platform Engineer',
        fitScore: 79,
        rationale: 'Builds on foundational programming while addressing architecture and database depth.',
        salaryBand: '$116k–$150k entry / $45–$55/hr intern',
        keySkills: ['Python / Node.js', 'PostgreSQL', 'Redis Caching', 'Docker', 'Distributed Systems'],
        demandOutlook: 'Strong Demand · +19% YoY',
        timeToJobReady: '10–12 weeks',
        learningDifficulty: 'Steep',
      },
    ],
    strengths:
      input.strengths.length > 0
        ? input.strengths.slice(0, 3)
        : ['Analytical problem decomposition', 'Hands-on coding foundations', 'Self-directed learning'],
    focusAreas:
      input.weaknesses.length > 0
        ? input.weaknesses.slice(0, 3).map((w) => `Close gap in: ${w}`)
        : ['System design patterns', 'Automated testing coverage', 'Quantified project storytelling'],
    readinessScore: 71,
    summary: `Based on your ${branchText} background and goal of ${primaryGoal}, you have a solid launchpad. Focusing on structured full-stack projects and addressing ${input.weaknesses[0] || 'architecture depth'} will raise your internship readiness quickly.`,
    generatedAt: new Date().toLocaleDateString('en-US', { month: 'short', day: '2-digit', year: 'numeric' }),
    isSampleFallback: true,
    fallbackReason: reason,
  };
}

export async function generateLearningRoadmap(input: {
  careerGoal: string;
  weeklyHours: number;
  currentSkills: string[];
  timeframeWeeks: number;
}): Promise<RoadmapPhase[]> {
  const ai = getClient();
  const prompt = `Build a ${input.timeframeWeeks}-week structured learning roadmap for a student targeting "${input.careerGoal}" who can study ${input.weeklyHours} hours/week.
Current skills: ${input.currentSkills.join(', ')}.
Create exactly 3 progressive phases matching level = "Beginner", "Intermediate", and "Advanced" in order.
For each phase include:
- recommendedLanguages: 2–3 programming languages or query languages to focus on
- technicalSkills: 3–4 concrete technical skills
- milestones: 3 actionable milestones with realistic free learning resources (such as MDN Web Docs, Full Stack Open, CS50, Roadmap.sh, Kaggle Learn, Official Docs, System Design Primer) and valid https:// URLs in freeResourceUrl.`;

  const response = await ai.models.generateContent({
    model: MODEL,
    contents: prompt,
    config: {
      systemInstruction:
        'You design practical, project-backed engineering learning roadmaps using strictly free, reputable educational resources.',
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: {
            id: { type: Type.STRING },
            phaseNumber: { type: Type.INTEGER },
            level: { type: Type.STRING },
            title: { type: Type.STRING },
            duration: { type: Type.STRING },
            focusSummary: { type: Type.STRING },
            recommendedLanguages: { type: Type.ARRAY, items: { type: Type.STRING } },
            technicalSkills: { type: Type.ARRAY, items: { type: Type.STRING } },
            milestones: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  id: { type: Type.STRING },
                  title: { type: Type.STRING },
                  resource: { type: Type.STRING },
                  freeResourceUrl: { type: Type.STRING },
                  estimatedHours: { type: Type.INTEGER },
                },
                required: ['id', 'title', 'resource', 'estimatedHours'],
              },
            },
          },
          required: [
            'id',
            'phaseNumber',
            'level',
            'title',
            'duration',
            'focusSummary',
            'recommendedLanguages',
            'technicalSkills',
            'milestones',
          ],
        },
      },
    },
  });

  const raw = JSON.parse((response.text ?? '[]').trim()) as Array<
    Omit<RoadmapPhase, 'milestones'> & {
      milestones: Array<{
        id: string;
        title: string;
        resource: string;
        freeResourceUrl?: string;
        estimatedHours: number;
      }>;
    }
  >;

  const levels: Array<'Beginner' | 'Intermediate' | 'Advanced'> = ['Beginner', 'Intermediate', 'Advanced'];
  return raw.map((phase, idx) => ({
    ...phase,
    id: phase.id || `phase-ai-${Date.now()}-${idx}`,
    phaseNumber: phase.phaseNumber || idx + 1,
    level:
      phase.level === 'Beginner' || phase.level === 'Intermediate' || phase.level === 'Advanced'
        ? phase.level
        : levels[Math.min(idx, 2)],
    recommendedLanguages: Array.isArray(phase.recommendedLanguages) ? phase.recommendedLanguages : [],
    technicalSkills: Array.isArray(phase.technicalSkills) ? phase.technicalSkills : [],
    milestones: (phase.milestones || []).map((m, mIdx) => ({
      ...m,
      id: m.id || `ms-ai-${Date.now()}-${idx}-${mIdx}`,
      freeResourceUrl: sanitizeHttpUrl(m.freeResourceUrl),
      completed: false,
    })),
  }));
}

export function buildSampleRoadmapFallback(careerGoal: string, timeframeWeeks: number): RoadmapPhase[] {
  const goal = careerGoal.trim() || 'Software Engineering';
  const span = Math.max(1, Math.round(timeframeWeeks / 3));
  return [
    {
      id: `phase-fb-1-${Date.now()}`,
      phaseNumber: 1,
      level: 'Beginner',
      title: `Foundations & Core Programming for ${goal}`,
      duration: `Weeks 1–${span}`,
      focusSummary: `Build strong language fluency, version control, and data modeling tailored for ${goal}.`,
      recommendedLanguages: ['Python', 'TypeScript', 'SQL'],
      technicalSkills: ['Data Structures', 'Git & GitHub', 'REST APIs', 'SQL Queries'],
      milestones: [
        {
          id: `ms-fb-1-${Date.now()}`,
          title: 'Complete core language syntax, types, and problem-solving drills',
          resource: 'Harvard CS50P / TypeScript Handbook (Free)',
          freeResourceUrl: 'https://www.typescriptlang.org/docs/handbook/intro.html',
          completed: false,
          estimatedHours: 8,
        },
        {
          id: `ms-fb-2-${Date.now()}`,
          title: 'Design relational tables and practice CRUD SQL queries',
          resource: 'PostgreSQL Tutorial & SQLBolt (Free)',
          freeResourceUrl: 'https://sqlbolt.com/',
          completed: false,
          estimatedHours: 6,
        },
        {
          id: `ms-fb-3-${Date.now()}`,
          title: 'Ship a clean REST API service with input validation',
          resource: 'Full Stack Open — Part 3 (Free)',
          freeResourceUrl: 'https://fullstackopen.com/en/part3',
          completed: false,
          estimatedHours: 7,
        },
      ],
    },
    {
      id: `phase-fb-2-${Date.now()}`,
      phaseNumber: 2,
      level: 'Intermediate',
      title: `Applied Frameworks, Testing & Architecture`,
      duration: `Weeks ${span + 1}–${span * 2}`,
      focusSummary: 'Combine frontend state, backend persistence, and automated testing in a cohesive application.',
      recommendedLanguages: ['TypeScript', 'Python', 'JSON Schema'],
      technicalSkills: ['React Architecture', 'Authentication', 'Automated Testing', 'API Integration'],
      milestones: [
        {
          id: `ms-fb-4-${Date.now()}`,
          title: 'Build an interactive dashboard consuming authenticated REST endpoints',
          resource: 'React Official Learn Docs (Free)',
          freeResourceUrl: 'https://react.dev/learn',
          completed: false,
          estimatedHours: 8,
        },
        {
          id: `ms-fb-5-${Date.now()}`,
          title: 'Add unit and integration tests covering edge cases',
          resource: 'Vitest Documentation (Free)',
          freeResourceUrl: 'https://vitest.dev/guide/',
          completed: false,
          estimatedHours: 5,
        },
        {
          id: `ms-fb-6-${Date.now()}`,
          title: 'Integrate an AI or data-processing workflow with error states',
          resource: 'Google AI Gemini API Quickstart (Free)',
          freeResourceUrl: 'https://ai.google.dev/gemini-api/docs',
          completed: false,
          estimatedHours: 6,
        },
      ],
    },
    {
      id: `phase-fb-3-${Date.now()}`,
      phaseNumber: 3,
      level: 'Advanced',
      title: `Production Scaling, Portfolio & Interview Prep`,
      duration: `Weeks ${span * 2 + 1}–${timeframeWeeks}`,
      focusSummary: `Polish your flagship ${goal} project, benchmark performance, and drill technical interviews.`,
      recommendedLanguages: ['TypeScript', 'Bash / Docker', 'SQL'],
      technicalSkills: ['System Design', 'Caching & Indexing', 'Container Deployment', 'Mock Interviews'],
      milestones: [
        {
          id: `ms-fb-7-${Date.now()}`,
          title: 'Deploy your capstone project with architecture documentation',
          resource: 'Roadmap.sh System Design Track (Free)',
          freeResourceUrl: 'https://roadmap.sh/system-design',
          completed: false,
          estimatedHours: 9,
        },
        {
          id: `ms-fb-8-${Date.now()}`,
          title: 'Study caching, rate limiting, and horizontal scaling trade-offs',
          resource: 'System Design Primer (Free)',
          freeResourceUrl: 'https://github.com/donnemartin/system-design-primer',
          completed: false,
          estimatedHours: 6,
        },
        {
          id: `ms-fb-9-${Date.now()}`,
          title: 'Complete 4 timed coding and behavioral STAR interviews',
          resource: 'Tech Interview Handbook (Free)',
          freeResourceUrl: 'https://www.techinterviewhandbook.org/',
          completed: false,
          estimatedHours: 6,
        },
      ],
    },
  ];
}

export async function analyzeSkillGaps(input: {
  targetRole: string;
  skills: { name: string; level: number }[];
}): Promise<SkillGapItem[]> {
  const ai = getClient();
  const prompt = `Evaluate skill gaps for a student aiming for "${input.targetRole}".
Current rated skills (0-100): ${input.skills.map((s) => `${s.name}: ${s.level}`).join(', ')}.
Return 6 core competency items comparing currentLevel vs targetLevel (0-100).
- Set missing = true for required role skills that are absent from the student's current list or rated below 40.
- Set learningOrder = 1..6 indicating the exact priority sequence of what to learn next.
- Set estimatedWeeks = integer weeks needed to close the gap.
- Set priority = "High" | "Medium" | "Low", category, and a specific actionable exercise (actionTip).`;

  const response = await ai.models.generateContent({
    model: MODEL,
    contents: prompt,
    config: {
      systemInstruction: 'You are a technical hiring bar assessor for internships and entry-level engineering roles.',
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: {
            skill: { type: Type.STRING },
            category: { type: Type.STRING },
            currentLevel: { type: Type.INTEGER },
            targetLevel: { type: Type.INTEGER },
            priority: { type: Type.STRING },
            missing: { type: Type.BOOLEAN },
            learningOrder: { type: Type.INTEGER },
            estimatedWeeks: { type: Type.INTEGER },
            actionTip: { type: Type.STRING },
          },
          required: [
            'skill',
            'category',
            'currentLevel',
            'targetLevel',
            'priority',
            'missing',
            'learningOrder',
            'estimatedWeeks',
            'actionTip',
          ],
        },
      },
    },
  });

  const parsed = JSON.parse((response.text ?? '[]').trim()) as SkillGapItem[];
  return parsed
    .map((item, idx) => ({
      ...item,
      priority: (item.priority === 'High' || item.priority === 'Low' ? item.priority : 'Medium') as
        | 'High'
        | 'Medium'
        | 'Low',
      missing: Boolean(item.missing || item.currentLevel < 40),
      learningOrder: item.learningOrder || idx + 1,
      estimatedWeeks: item.estimatedWeeks || 2,
    }))
    .sort((a, b) => (a.learningOrder ?? 99) - (b.learningOrder ?? 99));
}

export function buildSampleSkillGapFallback(
  targetRole: string,
  skills: { name: string; level: number }[]
): SkillGapItem[] {
  const lowerNames = skills.map((s) => s.name.toLowerCase());
  const hasTesting = lowerNames.some((n) => n.includes('test') || n.includes('vitest') || n.includes('jest'));
  const hasDocker = lowerNames.some((n) => n.includes('docker') || n.includes('ci') || n.includes('cloud'));
  const hasSysDesign = skills.find((s) => s.name.toLowerCase().includes('system'))?.level ?? 45;

  return [
    {
      skill: 'Automated Testing & CI',
      category: 'Quality Engineering',
      currentLevel: hasTesting ? 60 : 25,
      targetLevel: 82,
      priority: 'High',
      missing: !hasTesting,
      learningOrder: 1,
      estimatedWeeks: 2,
      actionTip: `Add integration and E2E test suites for ${targetRole} workflows in your flagship repository.`,
    },
    {
      skill: 'System Design & Caching',
      category: 'Architecture',
      currentLevel: hasSysDesign,
      targetLevel: 82,
      priority: 'High',
      missing: hasSysDesign < 40,
      learningOrder: 2,
      estimatedWeeks: 3,
      actionTip: 'Model rate limiting, read-through caching, and database indexing for a multi-tenant service.',
    },
    {
      skill: 'Docker & Cloud Deployment',
      category: 'Infrastructure',
      currentLevel: hasDocker ? 62 : 20,
      targetLevel: 76,
      priority: 'High',
      missing: !hasDocker,
      learningOrder: 3,
      estimatedWeeks: 2,
      actionTip: 'Write a multi-stage Dockerfile and deploy with healthcheck probes and environment configs.',
    },
    {
      skill: 'SQL Indexing & Data Modeling',
      category: 'Data Layer',
      currentLevel: skills.find((s) => s.name.toLowerCase().includes('sql'))?.level ?? 64,
      targetLevel: 84,
      priority: 'Medium',
      missing: false,
      learningOrder: 4,
      estimatedWeeks: 2,
      actionTip: 'Benchmark join queries using EXPLAIN ANALYZE and composite indexes.',
    },
    {
      skill: 'API Security & Auth Boundaries',
      category: 'Backend',
      currentLevel: 58,
      targetLevel: 82,
      priority: 'Medium',
      missing: false,
      learningOrder: 5,
      estimatedWeeks: 1,
      actionTip: 'Audit input validation, password hashing, and route-level authorization checks.',
    },
    {
      skill: 'Accessible Frontend Architecture',
      category: 'Frontend',
      currentLevel: skills.find((s) => s.name.toLowerCase().includes('react'))?.level ?? 76,
      targetLevel: 88,
      priority: 'Low',
      missing: false,
      learningOrder: 6,
      estimatedWeeks: 1,
      actionTip: 'Verify keyboard focus states, semantic labels, and loading/error states across all views.',
    },
  ];
}

export async function generateProjectIdeas(input: {
  careerGoal: string;
  experienceLevel: string;
  skills: { name: string; level: number }[];
  focusTopic: string;
}): Promise<ProjectRecommendation[]> {
  const ai = getClient();
  const skillsSummary =
    input.skills.length > 0
      ? input.skills.map((s) => `${s.name} (${s.level}%)`).join(', ')
      : 'Core programming fundamentals';
  const prompt = `Recommend 3 distinctive, resume-worthy portfolio projects for a student pursuing "${input.careerGoal}".
Current skill level / stage: ${input.experienceLevel}
Focus topic: ${input.focusTopic || 'Production full-stack & AI workflows'}
Current rated skills: ${skillsSummary}
Include exactly one "Beginner", one "Intermediate", and one "Advanced" project calibrated to their current skill levels.
Each project must include:
- deliverables: 3 concrete artifacts
- implementationSteps: 4–5 clear step-by-step build instructions
- resumeImpact: 1 quantified resume bullet template.`;

  const response = await ai.models.generateContent({
    model: MODEL,
    contents: prompt,
    config: {
      systemInstruction: 'You design standout student software engineering portfolio projects that impress recruiters.',
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: {
            title: { type: Type.STRING },
            difficulty: { type: Type.STRING },
            duration: { type: Type.STRING },
            summary: { type: Type.STRING },
            techStack: { type: Type.ARRAY, items: { type: Type.STRING } },
            resumeImpact: { type: Type.STRING },
            deliverables: { type: Type.ARRAY, items: { type: Type.STRING } },
            implementationSteps: { type: Type.ARRAY, items: { type: Type.STRING } },
          },
          required: [
            'title',
            'difficulty',
            'duration',
            'summary',
            'techStack',
            'resumeImpact',
            'deliverables',
            'implementationSteps',
          ],
        },
      },
    },
  });

  const raw = JSON.parse((response.text ?? '[]').trim()) as Array<
    Omit<ProjectRecommendation, 'id' | 'saved' | 'status'>
  >;
  const tiers: Array<'Beginner' | 'Intermediate' | 'Advanced'> = ['Beginner', 'Intermediate', 'Advanced'];
  return raw.map((proj, idx) => ({
    ...proj,
    id: `proj-ai-${Date.now()}-${idx}`,
    difficulty:
      proj.difficulty === 'Beginner' || proj.difficulty === 'Intermediate' || proj.difficulty === 'Advanced'
        ? proj.difficulty
        : tiers[Math.min(idx, 2)],
    implementationSteps: Array.isArray(proj.implementationSteps) ? proj.implementationSteps : [],
    status: 'not_started',
    saved: false,
  }));
}

export function buildSampleProjectsFallback(
  careerGoal: string,
  focusTopic: string,
  skills: { name: string; level: number }[] = []
): ProjectRecommendation[] {
  const goal = careerGoal.trim() || 'Full-Stack AI Engineer';
  const topic = focusTopic.trim() || 'Applied Engineering';
  const primarySkill = skills[0]?.name || 'TypeScript';
  const secondarySkill = skills[1]?.name || 'React';
  return [
    {
      id: `proj-fb-1-${Date.now()}`,
      title: `${topic} Readiness Tracker & Checklist`,
      difficulty: 'Beginner',
      duration: '1–2 weeks',
      summary: `A focused web application helping ${goal} learners organize daily study goals, skill checklists, and resource links.`,
      techStack: Array.from(new Set([primarySkill, secondarySkill, 'Tailwind CSS', 'Express'])),
      resumeImpact: `Built an interactive ${topic} tracker using ${primarySkill} with persistent REST storage and responsive UI.`,
      deliverables: ['Responsive checklist UI', 'REST persistence API', 'Progress analytics bar'],
      implementationSteps: [
        'Scaffold React components and TypeScript interfaces for study items and categories.',
        'Create Express GET/POST/PATCH endpoints with input validation.',
        'Connect progress percentage calculations to live UI updates.',
        'Deploy and document setup instructions with screenshots in README.',
      ],
      status: 'not_started',
      saved: false,
    },
    {
      id: `proj-fb-2-${Date.now()}`,
      title: `${goal} Portfolio Rubric & Feedback Studio`,
      difficulty: 'Intermediate',
      duration: '2–3 weeks',
      summary: `An automated project and code-quality reviewer tailored to ${topic} standards with structured scoring.`,
      techStack: ['TypeScript', 'React', 'Node.js', 'PostgreSQL', 'Gemini API'],
      resumeImpact: `Engineered structured rubric evaluation across 25+ sample ${topic} submissions with actionable fix suggestions.`,
      deliverables: ['Submission parser', 'Server-side AI rubric endpoint', 'Comparison dashboard'],
      implementationSteps: [
        'Design submission and evaluation history tables with clean foreign keys.',
        'Build a server-side structured JSON evaluation service with retry handling.',
        'Create a side-by-side comparison UI displaying scores and concrete rewrites.',
        'Add automated API tests verifying schema parsing and auth protection.',
      ],
      status: 'not_started',
      saved: false,
    },
    {
      id: `proj-fb-3-${Date.now()}`,
      title: `High-Throughput ${topic} Telemetry & Alert Pipeline`,
      difficulty: 'Advanced',
      duration: '3–4 weeks',
      summary: `A containerized event ingestion and Recharts analytics platform demonstrating production architecture for ${goal}.`,
      techStack: ['TypeScript', 'React', 'Recharts', 'Redis', 'Docker'],
      resumeImpact: `Designed cached event aggregation sustaining sub-75ms dashboard queries across 10k+ synthetic events.`,
      deliverables: ['Event ingestion API', 'Cached rollup worker', 'Containerized multi-service stack'],
      implementationSteps: [
        'Build an authenticated batch event ingestion endpoint with rate limiting.',
        'Implement background aggregation with Redis caching for time-series queries.',
        'Visualize throughput, latency, and anomaly alerts using Recharts.',
        'Containerize services with Docker Compose and write load-test benchmarks.',
      ],
      status: 'not_started',
      saved: false,
    },
  ];
}

export async function generateTailoredResume(input: {
  workspace: StudentWorkspace;
  targetRole: string;
  highlightNote?: string;
}): Promise<GeneratedResume> {
  const ai = getClient();
  const { profile, projects, roadmap } = input.workspace;
  const activeProjects = projects.filter((p) => p.status === 'completed' || p.status === 'in_progress');
  const chosenProjects = activeProjects.length > 0 ? activeProjects : projects.slice(0, 2);
  const completedMilestones = roadmap
    .flatMap((phase) => phase.milestones.filter((m) => m.completed).map((m) => m.title))
    .slice(0, 6);

  const prompt = `Generate a clean, ATS-friendly 1-page technical resume tailored for "${input.targetRole}".
Student: ${profile.name} (${profile.email})
Education: ${profile.major}, ${profile.university}, Class of ${profile.graduationYear}
Experience Level: ${profile.experienceLevel}
Verified Skills: ${profile.skills.map((s) => `${s.name} (${s.level}%)`).join(', ')}
Completed Learning Milestones: ${completedMilestones.join(' | ') || 'Core CS & full-stack milestones'}
Portfolio Projects:
${chosenProjects
  .map(
    (p) =>
      `- ${p.title} [${p.status}] (${p.techStack.join(', ')}): ${p.summary} Impact: ${p.resumeImpact}`
  )
  .join('\n')}
Additional Emphasis Note: ${input.highlightNote || 'Highlight quantifiable engineering impact and production readiness.'}

Return structured resume sections AND a clean plainTextResume formatted cleanly with ASCII headings (SUMMARY, EDUCATION, SKILLS, PROJECTS, RELEVANT COURSEWORK) with strong action verbs and zero markdown artifacts.`;

  const response = await ai.models.generateContent({
    model: MODEL,
    contents: prompt,
    config: {
      systemInstruction:
        'You are an ATS resume specialist and senior tech recruiter writing crisp, authentic engineering student resumes.',
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          headline: { type: Type.STRING },
          summary: { type: Type.STRING },
          educationLine: { type: Type.STRING },
          skillsGroups: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                label: { type: Type.STRING },
                items: { type: Type.ARRAY, items: { type: Type.STRING } },
              },
              required: ['label', 'items'],
            },
          },
          projects: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                title: { type: Type.STRING },
                techStack: { type: Type.ARRAY, items: { type: Type.STRING } },
                bullets: { type: Type.ARRAY, items: { type: Type.STRING } },
              },
              required: ['title', 'techStack', 'bullets'],
            },
          },
          courseworkAndMilestones: { type: Type.ARRAY, items: { type: Type.STRING } },
          plainTextResume: { type: Type.STRING },
        },
        required: [
          'headline',
          'summary',
          'educationLine',
          'skillsGroups',
          'projects',
          'courseworkAndMilestones',
          'plainTextResume',
        ],
      },
    },
  });

  const parsed = JSON.parse((response.text ?? '{}').trim()) as Omit<
    GeneratedResume,
    'targetRole' | 'generatedAt' | 'isSampleFallback'
  >;

  return {
    targetRole: input.targetRole,
    headline: parsed.headline || `${profile.name} — ${input.targetRole}`,
    summary: parsed.summary || profile.bio,
    educationLine:
      parsed.educationLine || `${profile.major}, ${profile.university} · Expected ${profile.graduationYear}`,
    skillsGroups: Array.isArray(parsed.skillsGroups) ? parsed.skillsGroups : [],
    projects: Array.isArray(parsed.projects) ? parsed.projects : [],
    courseworkAndMilestones: Array.isArray(parsed.courseworkAndMilestones) ? parsed.courseworkAndMilestones : [],
    plainTextResume: parsed.plainTextResume || '',
    generatedAt: new Date().toLocaleDateString('en-US', { month: 'short', day: '2-digit', year: 'numeric' }),
    isSampleFallback: false,
  };
}

export function buildSampleResumeFallback(workspace: StudentWorkspace, targetRole: string): GeneratedResume {
  const { profile, projects, roadmap } = workspace;
  const activeProjects = projects.filter((p) => p.status === 'completed' || p.status === 'in_progress');
  const chosenProjects = activeProjects.length > 0 ? activeProjects : projects.slice(0, 2);
  const completedMilestones = roadmap
    .flatMap((phase) => phase.milestones.filter((m) => m.completed).map((m) => m.title))
    .slice(0, 4);

  const groupedSkills = [
    {
      label: 'Core Stack',
      items: profile.skills.slice(0, 4).map((s) => s.name),
    },
    {
      label: 'Architecture & Tooling',
      items: profile.skills.slice(4).map((s) => s.name).concat(['Git', 'REST APIs']).slice(0, 5),
    },
  ].filter((g) => g.items.length > 0);

  const projectEntries = chosenProjects.map((p) => ({
    title: p.title,
    techStack: p.techStack,
    bullets: [
      p.resumeImpact,
      `Designed and built ${p.deliverables.slice(0, 2).join(' and ')} using ${p.techStack.slice(0, 3).join(', ')}.`,
    ],
  }));

  const summary = `${profile.major} student at ${profile.university} targeting ${targetRole} roles. Experienced shipping full-stack web apps with ${profile.skills
    .slice(0, 4)
    .map((s) => s.name)
    .join(', ')} and maintaining a ${profile.readinessScore}/100 technical readiness score.`;

  const educationLine = `${profile.major} — ${profile.university} (Expected ${profile.graduationYear})`;
  const coursework =
    completedMilestones.length > 0
      ? completedMilestones
      : ['Data Structures & Algorithms', 'Full-Stack Web Engineering', 'Database Systems'];

  const plainTextResume = [
    `${profile.name.toUpperCase()}`,
    `${profile.email} | ${targetRole} Candidate`,
    '',
    'SUMMARY',
    summary,
    '',
    'EDUCATION',
    educationLine,
    '',
    'TECHNICAL SKILLS',
    ...groupedSkills.map((g) => `${g.label}: ${g.items.join(', ')}`),
    '',
    'PROJECTS',
    ...projectEntries.flatMap((p) => [
      `${p.title} (${p.techStack.join(', ')})`,
      ...p.bullets.map((b) => `- ${b}`),
      '',
    ]),
    'RELEVANT COURSEWORK & VERIFIED MILESTONES',
    ...coursework.map((c) => `- ${c}`),
  ].join('\n');

  return {
    targetRole,
    headline: `${profile.name} — ${targetRole}`,
    summary,
    educationLine,
    skillsGroups: groupedSkills,
    projects: projectEntries,
    courseworkAndMilestones: coursework,
    plainTextResume,
    generatedAt: 'Sample Template',
    isSampleFallback: true,
  };
}

export async function reviewResumeText(input: {
  targetRole: string;
  resumeText: string;
}): Promise<ResumeReviewResult> {
  const ai = getClient();
  const prompt = `Review this student's resume content for a "${input.targetRole}" role.
Resume text:
${input.resumeText}

Return:
- atsScore (0-100)
- missingKeywords: 4-6 important ATS keywords expected for "${input.targetRole}" that are missing or weak in the resume
- summaryFeedback: concise executive assessment
- strengths: 3 concrete strengths
- improvements: 3 high-impact improvements
- rewrittenBullets: 2-3 rewritten bullet pairs (original -> improved with strong verbs and measurable impact).`;

  const response = await ai.models.generateContent({
    model: MODEL,
    contents: prompt,
    config: {
      systemInstruction: 'You are a technical recruiter and ATS specialist reviewing student engineering resumes.',
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          atsScore: { type: Type.INTEGER },
          missingKeywords: { type: Type.ARRAY, items: { type: Type.STRING } },
          summaryFeedback: { type: Type.STRING },
          strengths: { type: Type.ARRAY, items: { type: Type.STRING } },
          improvements: { type: Type.ARRAY, items: { type: Type.STRING } },
          rewrittenBullets: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                original: { type: Type.STRING },
                improved: { type: Type.STRING },
              },
              required: ['original', 'improved'],
            },
          },
        },
        required: [
          'atsScore',
          'missingKeywords',
          'summaryFeedback',
          'strengths',
          'improvements',
          'rewrittenBullets',
        ],
      },
    },
  });

  const parsed = JSON.parse((response.text ?? '{}').trim()) as ResumeReviewResult;
  return {
    ...parsed,
    missingKeywords: Array.isArray(parsed.missingKeywords) ? parsed.missingKeywords : [],
    isSampleFallback: false,
  };
}

export function buildSampleResumeReviewFallback(targetRole: string, resumeText: string): ResumeReviewResult {
  const lower = resumeText.toLowerCase();
  const roleKeywords = ['TypeScript', 'Testing', 'CI/CD', 'Docker', 'System Design', 'Metrics / Latency'];
  const missingKeywords = roleKeywords.filter((kw) => !lower.includes(kw.toLowerCase())).slice(0, 5);
  return {
    atsScore: Math.max(58, Math.min(84, 78 - missingKeywords.length * 4)),
    missingKeywords: missingKeywords.length > 0 ? missingKeywords : ['Unit Testing', 'REST API Telemetry', 'Docker'],
    summaryFeedback: `Solid baseline alignment for ${targetRole}. Adding quantified performance metrics and explicit testing/deployment keywords will improve ATS pass rates.`,
    strengths: [
      'Demonstrates hands-on project ownership beyond coursework',
      'Mentions relevant full-stack technologies cleanly',
      'Concise bullet formatting friendly to ATS parsers',
    ],
    improvements: [
      'Quantify user scale, latency reduction, or error-rate improvements on every project bullet',
      'Add an explicit Testing & Tooling skill line (Vitest, Docker, CI/CD)',
      'Move your strongest role-aligned project directly underneath Education',
    ],
    rewrittenBullets: [
      {
        original: 'Built a web workflow portal and integrated database queries.',
        improved:
          'Engineered a TypeScript + React workflow portal serving 180+ students, optimizing SQL queries to cut p95 page load time by 35%.',
      },
      {
        original: 'Created a code review assistant during a hackathon.',
        improved:
          'Shipped a schema-validated AI code review assistant in 36 hours with automated JSON validation and zero exposed client secrets.',
      },
    ],
    isSampleFallback: true,
  };
}

export async function generateInterviewQuestions(input: {
  targetRole: string;
  focusArea: string;
}): Promise<InterviewQuestionPack> {
  const ai = getClient();
  const prompt = `Generate 4 realistic internship/entry-level interview questions for "${input.targetRole}" focusing on "${input.focusArea}". Mix Behavioral, Technical, and System Design.`;

  const response = await ai.models.generateContent({
    model: MODEL,
    contents: prompt,
    config: {
      systemInstruction: 'You create realistic engineering interview prompts with helpful preparation hints.',
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          role: { type: Type.STRING },
          questions: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                id: { type: Type.STRING },
                type: { type: Type.STRING },
                question: { type: Type.STRING },
                hint: { type: Type.STRING },
              },
              required: ['id', 'type', 'question', 'hint'],
            },
          },
        },
        required: ['role', 'questions'],
      },
    },
  });

  const parsed = JSON.parse((response.text ?? '{}').trim()) as InterviewQuestionPack;
  return {
    role: parsed.role || input.targetRole,
    questions: (parsed.questions || []).map((q, idx) => ({
      ...q,
      id: q.id || `iq-${Date.now()}-${idx}`,
      type: q.type === 'Behavioral' || q.type === 'System Design' ? q.type : 'Technical',
    })),
  };
}

export function buildSampleInterviewPackFallback(targetRole: string, focusArea: string): InterviewQuestionPack {
  return {
    role: targetRole,
    questions: [
      {
        id: `iq-fb-1-${Date.now()}`,
        type: 'Behavioral',
        question: `Tell me about a time you resolved an unexpected bug or trade-off while building a ${targetRole} project.`,
        hint: 'Use STAR: clarify the exact symptom, diagnostic steps, fix, and measurable outcome.',
      },
      {
        id: `iq-fb-2-${Date.now()}`,
        type: 'Technical',
        question: `How do you structure client-server state, validation, and error recovery for ${focusArea || 'a modern web workflow'}?`,
        hint: 'Discuss loading/error states, schema validation at the boundary, and optimistic vs confirmed updates.',
      },
      {
        id: `iq-fb-3-${Date.now()}`,
        type: 'System Design',
        question: `Design a rate-limited API endpoint for ${targetRole} analytics that stays responsive under burst traffic.`,
        hint: 'Cover caching strategy, pagination, per-user rate limits, and graceful fallback behavior.',
      },
      {
        id: `iq-fb-4-${Date.now()}`,
        type: 'Technical',
        question: 'What tests would you write first before shipping a critical authentication or scoring feature?',
        hint: 'Contrast fast unit tests for scoring math with integration tests for auth guards and invalid payloads.',
      },
    ],
  };
}

export async function evaluateInterviewAnswer(input: {
  question: string;
  answer: string;
  targetRole: string;
}): Promise<InterviewFeedback> {
  const ai = getClient();
  const prompt = `Evaluate this student's answer for a "${input.targetRole}" interview.
Question: ${input.question}
Candidate Answer: ${input.answer}

Return a score (0-100), 2-3 specific strengths, 2-3 concrete gaps, a concise sampleStrongAnswer, and 1 realistic followUpQuestion.`;

  const response = await ai.models.generateContent({
    model: MODEL,
    contents: prompt,
    config: {
      systemInstruction: 'You are a calibrated, constructive senior software engineering interviewer.',
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          score: { type: Type.INTEGER },
          strengths: { type: Type.ARRAY, items: { type: Type.STRING } },
          gaps: { type: Type.ARRAY, items: { type: Type.STRING } },
          sampleStrongAnswer: { type: Type.STRING },
          followUpQuestion: { type: Type.STRING },
        },
        required: ['score', 'strengths', 'gaps', 'sampleStrongAnswer', 'followUpQuestion'],
      },
    },
  });

  return JSON.parse((response.text ?? '{}').trim()) as InterviewFeedback;
}

export function buildSampleInterviewFeedbackFallback(targetRole: string, answer: string): InterviewFeedback {
  const words = answer.trim().split(/\s+/).length;
  const hasNumbers = /\d/.test(answer);
  const score = Math.min(86, Math.max(62, 60 + Math.min(18, Math.floor(words / 5)) + (hasNumbers ? 8 : 0)));
  return {
    score,
    strengths: [
      'Addresses the core prompt directly with relevant engineering terminology',
      words >= 45 ? 'Provides solid narrative context rather than a one-line response' : 'Concise and focused opening statement',
    ],
    gaps: [
      hasNumbers
        ? 'Clarify the exact architectural trade-off or alternative you rejected'
        : 'Include a concrete metric (latency, test coverage, or user impact) to anchor your result',
      `Connect your final reflection back to what you would apply in a ${targetRole} team`,
    ],
    sampleStrongAnswer:
      'When our API latency spiked during peak student submissions, I profiled the database queries, identified an N+1 join pattern, and introduced a composite index plus server-side caching. That cut p95 latency from 620ms to 110ms and prevented request timeouts during demo day.',
    followUpQuestion: 'If traffic grew 10x next semester, what bottleneck would appear next and how would you measure it?',
  };
}

const ALLOWED_ROUTES: AppRoute[] = [
  'dashboard',
  'assessment',
  'roadmap',
  'skill-gap',
  'projects',
  'hackathons',
  'internships',
  'resume-interview',
  'assistant',
  'profile',
];

function normalizeRoute(route?: string): AppRoute {
  if (route && ALLOWED_ROUTES.includes(route as AppRoute)) {
    return route as AppRoute;
  }
  return 'roadmap';
}

export async function askCareerAssistant(input: {
  workspace: StudentWorkspace;
  message: string;
}): Promise<{ reply: string; nextBestActions: NextBestActionItem[] }> {
  const ai = getClient();
  const { profile, tasks, roadmap, projects, skillGaps, internships, hackathons } = input.workspace;

  const completedMilestones = roadmap.flatMap((p) => p.milestones.filter((m) => m.completed).map((m) => m.title));
  const pendingMilestones = roadmap.flatMap((p) => p.milestones.filter((m) => !m.completed).map((m) => m.title));

  const contextSummary = `Student Profile:
- Name: ${profile.name} (${profile.major}, Class of ${profile.graduationYear})
- Target Career Goal: ${profile.careerGoal}
- Career Readiness Score: ${profile.readinessScore}/100
- Learning Roadmap Completion: ${profile.learningProgress}%
- Completed Roadmap Milestones (${completedMilestones.length}): ${completedMilestones.slice(0, 6).join('; ') || 'None yet'}
- Remaining Roadmap Milestones (${pendingMilestones.length}): ${pendingMilestones.slice(0, 5).join('; ') || 'All complete'}
- Portfolio Projects Progress: ${projects
    .map((p) => `${p.title} [${p.difficulty}, ${p.status}]`)
    .join('; ')}
- Top Skills: ${profile.skills.map((s) => `${s.name} (${s.level}%)`).join(', ')}
- Skill Gaps: ${skillGaps
    .map(
      (g) =>
        `${g.skill} (${g.priority}${g.missing ? ', Missing' : ''}, ${g.currentLevel}% vs ${g.targetLevel}%)`
    )
    .join('; ')}
- Pending Daily Tasks: ${tasks
    .filter((t) => !t.completed)
    .map((t) => t.title)
    .join('; ') || 'None'}
- Nearest Deadlines: ${internships[0]?.role} at ${internships[0]?.company} (${internships[0]?.deadline}), ${hackathons[0]?.title} (${hackathons[0]?.deadline})`;

  const recentConversation = input.workspace.chatHistory
    .slice(-6)
    .map((m) => `${m.role === 'user' ? 'Student' : 'Career OS'}: ${m.content}`)
    .join('\n');

  const response = await ai.models.generateContent({
    model: MODEL,
    contents: `${contextSummary}\n\nRecent conversation:\n${recentConversation}\n\nStudent question: ${input.message}\n\nRespond with a concise personalized reply AND 2–3 concrete Next Best Actions targeting routes from: dashboard, assessment, roadmap, skill-gap, projects, hackathons, internships, resume-interview, profile.`,
    config: {
      systemInstruction:
        'You are the Career OS Personal Mentor. Give concise, practical, profile-grounded advice under 200 words, plus 2-3 specific Next Best Action cards mapped to Career OS modules.',
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          reply: { type: Type.STRING },
          nextBestActions: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                title: { type: Type.STRING },
                reason: { type: Type.STRING },
                targetRoute: { type: Type.STRING },
                actionLabel: { type: Type.STRING },
              },
              required: ['title', 'reason', 'targetRoute', 'actionLabel'],
            },
          },
        },
        required: ['reply', 'nextBestActions'],
      },
    },
  });

  const parsed = JSON.parse((response.text ?? '{}').trim()) as {
    reply?: string;
    nextBestActions?: Array<{ title: string; reason: string; targetRoute: string; actionLabel: string }>;
  };

  return {
    reply: (parsed.reply ?? '').trim() || 'Focus on your highest-priority skill gap and next portfolio milestone.',
    nextBestActions: (parsed.nextBestActions || []).slice(0, 3).map((item) => ({
      title: item.title,
      reason: item.reason,
      targetRoute: normalizeRoute(item.targetRoute),
      actionLabel: item.actionLabel || 'Open Module',
    })),
  };
}

export function buildSampleAssistantFallback(
  workspace: StudentWorkspace,
  message: string
): { reply: string; nextBestActions: NextBestActionItem[] } {
  const { profile, skillGaps, projects, roadmap, internships } = workspace;
  const topGap = skillGaps.find((g) => g.priority === 'High') || skillGaps[0];
  const nextMilestone = roadmap.flatMap((p) => p.milestones).find((m) => !m.completed);
  const inProgressProject = projects.find((p) => p.status === 'in_progress') || projects[0];
  const nextIntern = [...internships].sort((a, b) => a.daysLeft - b.daysLeft)[0];

  const reply = [
    `Based on your ${profile.careerGoal} goal (${profile.readinessScore}/100 readiness, ${profile.learningProgress}% roadmap complete) and your question ("${message.slice(0, 90)}"), here is your focused plan:`,
    topGap
      ? `1. Priority Skill Gap: Lift ${topGap.skill} from ${topGap.currentLevel}% toward ${topGap.targetLevel}% — ${topGap.actionTip}`
      : '1. Keep building core technical depth.',
    nextMilestone
      ? `2. Next Roadmap Milestone: Complete "${nextMilestone.title}" (${nextMilestone.estimatedHours}h).`
      : '2. All current roadmap milestones are complete — consider generating an advanced phase.',
    inProgressProject
      ? `3. Portfolio Proof: Finish "${inProgressProject.title}" (${inProgressProject.status.replace('_', ' ')}) and add its metrics to your ATS resume before ${nextIntern?.company || 'upcoming internship'} deadlines.`
      : '3. Start a tiered portfolio project to turn your roadmap skills into recruiter proof.',
  ].join('\n\n');

  return {
    reply,
    nextBestActions: [
      {
        title: topGap ? `Close ${topGap.skill} gap` : 'Audit Skill Readiness',
        reason: topGap ? `${topGap.currentLevel}% → ${topGap.targetLevel}% target` : 'Check priority skill order',
        targetRoute: 'skill-gap',
        actionLabel: 'Open Skill Gap Analyzer',
      },
      {
        title: nextMilestone ? `Complete: ${nextMilestone.title.slice(0, 42)}` : 'Review Learning Roadmap',
        reason: `Roadmap is currently ${profile.learningProgress}% complete`,
        targetRoute: 'roadmap',
        actionLabel: 'Continue Roadmap',
      },
      {
        title: 'Generate ATS Resume & Practice Interview',
        reason: nextIntern ? `${nextIntern.company} cutoff in ${nextIntern.daysLeft} days` : 'Prep for upcoming screens',
        targetRoute: 'resume-interview',
        actionLabel: 'Open Resume & Prep',
      },
    ],
  };
}
