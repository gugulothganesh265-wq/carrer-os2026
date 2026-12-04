import type {
  AssessmentResult,
  GeneratedResume,
  InterviewFeedback,
  InterviewQuestionPack,
  NextBestActionItem,
  ProjectStatus,
  ResumeReviewResult,
  StudentWorkspace,
  UserProfile,
} from '../types';

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

const inflightRequests = new Map<string, Promise<unknown>>();

async function request<T>(path: string, options: RequestInit = {}, token?: string | null): Promise<T> {
  const method = (options.method || 'GET').toUpperCase();
  const bodyKey = typeof options.body === 'string' ? options.body : '';
  const dedupKey = `${method}:${path}:${token || ''}:${bodyKey}`;

  const existing = inflightRequests.get(dedupKey);
  if (existing) {
    return existing as Promise<T>;
  }

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...((options.headers as Record<string, string>) || {}),
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const promise = (async () => {
    const res = await fetch(`/api${path}`, {
      ...options,
      headers,
    });

    const data = (await res.json().catch(() => ({}))) as { error?: string } & T;
    if (!res.ok) {
      throw new ApiError(data.error || `Request failed (${res.status})`, res.status);
    }
    return data;
  })().finally(() => {
    inflightRequests.delete(dedupKey);
  });

  inflightRequests.set(dedupKey, promise);
  return promise;
}

export const api = {
  register(payload: {
    name: string;
    email: string;
    password: string;
    university?: string;
    major?: string;
    graduationYear?: string;
    careerGoal?: string;
  }) {
    return request<{ token: string; workspace: StudentWorkspace }>('/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  login(payload: { email: string; password: string }) {
    return request<{ token: string; workspace: StudentWorkspace }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  loginDemo() {
    return request<{ token: string; workspace: StudentWorkspace }>('/auth/demo', {
      method: 'POST',
    });
  },

  updateProfile(token: string, payload: Partial<UserProfile>) {
    return request<{ workspace: StudentWorkspace }>(
      '/profile',
      { method: 'PUT', body: JSON.stringify(payload) },
      token
    );
  },

  addTask(token: string, payload: { title: string; category: string; estimatedMinutes: number; dueLabel: string }) {
    return request<{ workspace: StudentWorkspace }>(
      '/tasks',
      { method: 'POST', body: JSON.stringify(payload) },
      token
    );
  },

  toggleTask(token: string, taskId: string) {
    return request<{ workspace: StudentWorkspace }>(`/tasks/${encodeURIComponent(taskId)}/toggle`, { method: 'PATCH' }, token);
  },

  deleteTask(token: string, taskId: string) {
    return request<{ workspace: StudentWorkspace }>(`/tasks/${encodeURIComponent(taskId)}`, { method: 'DELETE' }, token);
  },

  toggleMilestone(token: string, milestoneId: string) {
    return request<{ workspace: StudentWorkspace }>(
      `/roadmap/milestone/${encodeURIComponent(milestoneId)}/toggle`,
      { method: 'PATCH' },
      token
    );
  },

  toggleProjectSave(token: string, projectId: string) {
    return request<{ workspace: StudentWorkspace }>(
      `/projects/${encodeURIComponent(projectId)}/toggle-save`,
      { method: 'PATCH' },
      token
    );
  },

  setProjectStatus(token: string, projectId: string, status: ProjectStatus) {
    return request<{ workspace: StudentWorkspace }>(
      `/projects/${encodeURIComponent(projectId)}/status`,
      { method: 'PATCH', body: JSON.stringify({ status }) },
      token
    );
  },

  hackathonAction(token: string, id: string, action: 'bookmark' | 'apply') {
    return request<{ workspace: StudentWorkspace }>(
      `/hackathons/${encodeURIComponent(id)}/action`,
      { method: 'PATCH', body: JSON.stringify({ action }) },
      token
    );
  },

  refreshHackathons(token: string) {
    return request<{ workspace: StudentWorkspace; source: 'live' | 'sample'; warning?: string }>(
      '/hackathons/refresh',
      { method: 'POST' },
      token
    );
  },

  internshipAction(token: string, id: string, action: 'bookmark' | 'apply') {
    return request<{ workspace: StudentWorkspace }>(
      `/internships/${encodeURIComponent(id)}/action`,
      { method: 'PATCH', body: JSON.stringify({ action }) },
      token
    );
  },

  refreshInternships(token: string) {
    return request<{ workspace: StudentWorkspace; warning?: string }>(
      '/internships/refresh',
      { method: 'POST' },
      token
    );
  },

  runAssessment(
    token: string,
    payload: {
      interests: string[];
      strengths: string[];
      weaknesses: string[];
      educationLevel: string;
      branch: string;
      careerGoals: string;
      preferredWorkStyle: string;
      currentSkills: string[];
    }
  ) {
    return request<{ result: AssessmentResult; workspace: StudentWorkspace; warning?: string }>(
      '/ai/assessment',
      { method: 'POST', body: JSON.stringify(payload) },
      token
    );
  },

  selectCareerGoal(token: string, payload: { careerGoal: string; generateRoadmap?: boolean; weeklyHours?: number }) {
    return request<{ workspace: StudentWorkspace; warning?: string }>(
      '/career-goal/select',
      { method: 'POST', body: JSON.stringify(payload) },
      token
    );
  },

  generateRoadmap(token: string, payload: { careerGoal: string; weeklyHours: number; timeframeWeeks: number }) {
    return request<{ workspace: StudentWorkspace; warning?: string }>(
      '/ai/roadmap',
      { method: 'POST', body: JSON.stringify(payload) },
      token
    );
  },

  analyzeSkillGaps(token: string, payload: { targetRole: string; skills: { name: string; level: number }[] }) {
    return request<{ workspace: StudentWorkspace; warning?: string }>(
      '/ai/skill-gap',
      { method: 'POST', body: JSON.stringify(payload) },
      token
    );
  },

  generateProjects(token: string, payload: { careerGoal: string; focusTopic: string }) {
    return request<{ workspace: StudentWorkspace; warning?: string }>(
      '/ai/projects',
      { method: 'POST', body: JSON.stringify(payload) },
      token
    );
  },

  buildTailoredResume(token: string, payload: { targetRole: string; highlightNote?: string }) {
    return request<{ resume: GeneratedResume; workspace: StudentWorkspace; warning?: string }>(
      '/ai/resume-build',
      { method: 'POST', body: JSON.stringify(payload) },
      token
    );
  },

  reviewResume(token: string, payload: { targetRole: string; resumeText: string }) {
    return request<{ review: ResumeReviewResult; workspace: StudentWorkspace; warning?: string }>(
      '/ai/resume-review',
      { method: 'POST', body: JSON.stringify(payload) },
      token
    );
  },

  generateInterviewQuestions(token: string, payload: { targetRole: string; focusArea: string }) {
    return request<{ pack: InterviewQuestionPack; warning?: string }>(
      '/ai/interview-questions',
      { method: 'POST', body: JSON.stringify(payload) },
      token
    );
  },

  evaluateInterviewAnswer(token: string, payload: { question: string; answer: string; targetRole: string }) {
    return request<{ feedback: InterviewFeedback; workspace: StudentWorkspace; warning?: string }>(
      '/ai/interview-evaluate',
      { method: 'POST', body: JSON.stringify(payload) },
      token
    );
  },

  askAssistant(token: string, message: string) {
    return request<{
      reply: string;
      nextBestActions: NextBestActionItem[];
      workspace: StudentWorkspace;
      warning?: string;
    }>(
      '/ai/assistant',
      { method: 'POST', body: JSON.stringify({ message }) },
      token
    );
  },

  resetAssistant(token: string) {
    return request<{ workspace: StudentWorkspace }>('/ai/assistant', { method: 'DELETE' }, token);
  },
};
