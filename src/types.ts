export type AppRoute =
  | 'dashboard'
  | 'assessment'
  | 'roadmap'
  | 'skill-gap'
  | 'projects'
  | 'hackathons'
  | 'internships'
  | 'resume-interview'
  | 'assistant'
  | 'profile';

export interface SkillEntry {
  name: string;
  level: number;
  category: string;
}

export interface UserProfile {
  id: string;
  name: string;
  email: string;
  university: string;
  major: string;
  graduationYear: string;
  careerGoal: string;
  experienceLevel: string;
  bio: string;
  avatarUrl: string;
  skills: SkillEntry[];
  interests: string[];
  readinessScore: number;
  learningProgress: number;
  streakDays: number;
  isDemo?: boolean;
  createdAt: string;
}

export interface DailyTask {
  id: string;
  title: string;
  category: string;
  estimatedMinutes: number;
  completed: boolean;
  dueLabel: string;
}

export interface WeeklyProgressPoint {
  day: string;
  hours: number;
  tasksCompleted: number;
  readinessDelta: number;
}

export interface RoadmapMilestone {
  id: string;
  title: string;
  resource: string;
  freeResourceUrl?: string;
  completed: boolean;
  estimatedHours: number;
}

export interface RoadmapPhase {
  id: string;
  phaseNumber: number;
  level: 'Beginner' | 'Intermediate' | 'Advanced';
  title: string;
  duration: string;
  focusSummary: string;
  recommendedLanguages: string[];
  technicalSkills: string[];
  milestones: RoadmapMilestone[];
}

export interface SkillGapItem {
  skill: string;
  category: string;
  currentLevel: number;
  targetLevel: number;
  priority: 'High' | 'Medium' | 'Low';
  missing?: boolean;
  learningOrder?: number;
  estimatedWeeks?: number;
  actionTip: string;
}

export type ProjectStatus = 'not_started' | 'in_progress' | 'completed';

export interface ProjectRecommendation {
  id: string;
  title: string;
  difficulty: 'Beginner' | 'Intermediate' | 'Advanced';
  duration: string;
  summary: string;
  techStack: string[];
  resumeImpact: string;
  deliverables: string[];
  implementationSteps: string[];
  status: ProjectStatus;
  saved: boolean;
}

export interface HackathonItem {
  id: string;
  title: string;
  organizer: string;
  mode: 'Online' | 'Hybrid' | 'Offline';
  location: string;
  dateLabel: string;
  deadline: string;
  daysLeft: number;
  prizePool: string;
  eligibility: string;
  domain: 'AI/ML' | 'Web/Full-Stack' | 'FinTech' | 'Open Innovation';
  themes: string[];
  matchScore: number;
  registrationUrl: string;
  sourceType: 'live' | 'sample';
  bookmarked: boolean;
  applied: boolean;
}

export interface InternshipItem {
  id: string;
  role: string;
  company: string;
  location: string;
  mode: 'Remote' | 'Hybrid' | 'On-site';
  stipend: string;
  eligibility: string;
  domain: 'AI/ML' | 'Full-Stack' | 'Backend' | 'Developer Tools';
  deadline: string;
  daysLeft: number;
  requiredSkills: string[];
  matchScore: number;
  applyUrl: string;
  sourceType: 'live' | 'sample';
  bookmarked: boolean;
  applied: boolean;
}

export interface AchievementBadge {
  id: string;
  title: string;
  description: string;
  earned: boolean;
  earnedDate?: string;
  category: string;
}

export interface ActivityItem {
  id: string;
  title: string;
  detail: string;
  timestamp: string;
  type: 'task' | 'assessment' | 'roadmap' | 'opportunity' | 'prep';
}

export interface AssessmentRecommendation {
  role: string;
  fitScore: number;
  rationale: string;
  salaryBand: string;
  keySkills: string[];
  demandOutlook: string;
  timeToJobReady: string;
  learningDifficulty: 'Accessible' | 'Moderate' | 'Steep';
}

export interface AssessmentResult {
  identifiedInterests: string[];
  identifiedCoreSkills: string[];
  recommendedRoles: AssessmentRecommendation[];
  strengths: string[];
  focusAreas: string[];
  readinessScore: number;
  summary: string;
  generatedAt: string;
  isSampleFallback?: boolean;
  fallbackReason?: string;
}

export interface ResumeReviewResult {
  atsScore: number;
  missingKeywords: string[];
  summaryFeedback: string;
  strengths: string[];
  improvements: string[];
  rewrittenBullets: {
    original: string;
    improved: string;
  }[];
  isSampleFallback?: boolean;
}

export interface GeneratedResumeProject {
  title: string;
  techStack: string[];
  bullets: string[];
}

export interface GeneratedResume {
  targetRole: string;
  headline: string;
  summary: string;
  educationLine: string;
  skillsGroups: {
    label: string;
    items: string[];
  }[];
  projects: GeneratedResumeProject[];
  courseworkAndMilestones: string[];
  plainTextResume: string;
  generatedAt: string;
  isSampleFallback?: boolean;
}

export interface InterviewQuestionPack {
  role: string;
  questions: {
    id: string;
    type: 'Behavioral' | 'Technical' | 'System Design';
    question: string;
    hint: string;
  }[];
}

export interface InterviewFeedback {
  score: number;
  strengths: string[];
  gaps: string[];
  sampleStrongAnswer: string;
  followUpQuestion: string;
}

export interface NextBestActionItem {
  title: string;
  reason: string;
  targetRoute: AppRoute;
  actionLabel: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
  nextBestActions?: NextBestActionItem[];
}

export interface StudentWorkspace {
  profile: UserProfile;
  tasks: DailyTask[];
  weeklyProgress: WeeklyProgressPoint[];
  roadmap: RoadmapPhase[];
  skillGaps: SkillGapItem[];
  projects: ProjectRecommendation[];
  hackathons: HackathonItem[];
  internships: InternshipItem[];
  achievements: AchievementBadge[];
  activities: ActivityItem[];
  lastAssessment: AssessmentResult | null;
  lastGeneratedResume?: GeneratedResume | null;
  chatHistory: ChatMessage[];
}
