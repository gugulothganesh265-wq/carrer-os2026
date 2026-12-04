import { z } from 'zod';
import type { Response } from 'express';

const CONTROL_CHARS_RE = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g;
const HTML_TAG_RE = /<\/?[a-z][^>]*>/gi;

export function sanitizePlainText(input: string, maxLength = 500): string {
  return input
    .replace(CONTROL_CHARS_RE, '')
    .replace(HTML_TAG_RE, '')
    .trim()
    .slice(0, maxLength);
}

export function sanitizeHttpUrl(url?: string): string | undefined {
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

const safeIdRegex = /^[a-zA-Z0-9_-]{1,80}$/;
export const safeIdSchema = z
  .string()
  .trim()
  .regex(safeIdRegex, 'Invalid identifier format.');

const sanitizedString = (minLen: number, maxLen: number, message?: string) =>
  z
    .string()
    .transform((val) => sanitizePlainText(val, maxLen))
    .refine((val) => val.length >= minLen, {
      message: message || `Must be at least ${minLen} characters.`,
    });

export const registerSchema = z.object({
  name: sanitizedString(2, 80, 'Please enter your full name (at least 2 characters).'),
  email: z
    .string()
    .trim()
    .toLowerCase()
    .max(120, 'Email must be 120 characters or fewer.')
    .email('Please provide a valid email address.'),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters long.')
    .max(128, 'Password must be 128 characters or fewer.'),
  university: z
    .string()
    .optional()
    .transform((v) => (typeof v === 'string' && v.trim() ? sanitizePlainText(v, 100) : undefined)),
  major: z
    .string()
    .optional()
    .transform((v) => (typeof v === 'string' && v.trim() ? sanitizePlainText(v, 100) : undefined)),
  graduationYear: z
    .string()
    .optional()
    .transform((v) => (typeof v === 'string' && v.trim() ? sanitizePlainText(v, 10) : undefined)),
  careerGoal: z
    .string()
    .optional()
    .transform((v) => (typeof v === 'string' && v.trim() ? sanitizePlainText(v, 80) : undefined)),
});

export const loginSchema = z.object({
  email: z
    .string()
    .trim()
    .toLowerCase()
    .max(120)
    .email('Valid email and password are required.'),
  password: z.string().min(1, 'Email and password are required.').max(128),
});

export const profileUpdateSchema = z.object({
  name: z
    .string()
    .optional()
    .transform((v) => (typeof v === 'string' ? sanitizePlainText(v, 80) : undefined)),
  university: z
    .string()
    .optional()
    .transform((v) => (typeof v === 'string' ? sanitizePlainText(v, 100) : undefined)),
  major: z
    .string()
    .optional()
    .transform((v) => (typeof v === 'string' ? sanitizePlainText(v, 100) : undefined)),
  graduationYear: z
    .string()
    .optional()
    .transform((v) => (typeof v === 'string' ? sanitizePlainText(v, 10) : undefined)),
  careerGoal: z
    .string()
    .optional()
    .transform((v) => (typeof v === 'string' ? sanitizePlainText(v, 80) : undefined)),
  experienceLevel: z
    .string()
    .optional()
    .transform((v) => (typeof v === 'string' ? sanitizePlainText(v, 60) : undefined)),
  bio: z
    .string()
    .optional()
    .transform((v) => (typeof v === 'string' ? sanitizePlainText(v, 400) : undefined)),
  skills: z
    .array(
      z.object({
        name: sanitizedString(1, 50, 'Skill name is required.'),
        level: z.coerce.number().min(0).max(100),
        category: z
          .string()
          .optional()
          .transform((v) => (typeof v === 'string' && v.trim() ? sanitizePlainText(v, 40) : 'Core')),
      })
    )
    .max(15, 'At most 15 skills are supported.')
    .optional(),
  interests: z
    .array(sanitizedString(1, 40))
    .max(12, 'At most 12 interests are supported.')
    .optional(),
});

export const addTaskSchema = z.object({
  title: sanitizedString(2, 140, 'Task title must be at least 2 characters.'),
  category: z
    .string()
    .optional()
    .transform((v) => (typeof v === 'string' && v.trim() ? sanitizePlainText(v, 30) : 'Learning')),
  estimatedMinutes: z.coerce.number().int().min(5).max(240).default(30),
  dueLabel: z
    .string()
    .optional()
    .transform((v) => (typeof v === 'string' && v.trim() ? sanitizePlainText(v, 40) : 'Today')),
});

export const projectStatusSchema = z.object({
  status: z.enum(['not_started', 'in_progress', 'completed'], {
    message: 'Invalid project status.',
  }),
});

export const opportunityActionSchema = z.object({
  action: z.enum(['bookmark', 'apply'], {
    message: 'Invalid opportunity action.',
  }),
});

export const assessmentSchema = z.object({
  interests: z
    .array(sanitizedString(1, 60))
    .min(1, 'Please select at least one interest area.')
    .max(12),
  strengths: z
    .array(sanitizedString(1, 80))
    .min(1, 'Please provide at least one personal or technical strength.')
    .max(10),
  weaknesses: z
    .array(sanitizedString(1, 80))
    .min(1, 'Please provide at least one growth area or weakness.')
    .max(10),
  educationLevel: sanitizedString(2, 60, 'Please specify your education level and academic branch/major.'),
  branch: sanitizedString(2, 80, 'Please specify your education level and academic branch/major.'),
  careerGoals: sanitizedString(2, 140, 'Please describe your target career goal.'),
  preferredWorkStyle: z
    .string()
    .optional()
    .transform((v) =>
      typeof v === 'string' && v.trim()
        ? sanitizePlainText(v, 100)
        : 'Product-focused engineering team'
    ),
  currentSkills: z
    .array(sanitizedString(1, 50))
    .max(15)
    .optional()
    .default([]),
});

export const selectCareerGoalSchema = z.object({
  careerGoal: sanitizedString(2, 100, 'Please select a valid career goal.'),
  generateRoadmap: z.boolean().optional().default(true),
  weeklyHours: z.coerce.number().int().min(3).max(40).optional().default(10),
});

export const generateRoadmapSchema = z.object({
  careerGoal: z
    .string()
    .optional()
    .transform((v) => (typeof v === 'string' && v.trim() ? sanitizePlainText(v, 100) : undefined)),
  weeklyHours: z.coerce.number().int().min(3).max(40).optional().default(10),
  timeframeWeeks: z.coerce.number().int().min(4).max(24).optional().default(9),
});

export const skillGapSchema = z.object({
  targetRole: z
    .string()
    .optional()
    .transform((v) => (typeof v === 'string' && v.trim() ? sanitizePlainText(v, 100) : undefined)),
  skills: z
    .array(
      z.object({
        name: sanitizedString(1, 50),
        level: z.coerce.number().min(0).max(100),
      })
    )
    .max(20)
    .optional(),
});

export const generateProjectsSchema = z.object({
  careerGoal: z
    .string()
    .optional()
    .transform((v) => (typeof v === 'string' && v.trim() ? sanitizePlainText(v, 100) : undefined)),
  focusTopic: z
    .string()
    .optional()
    .transform((v) =>
      typeof v === 'string' && v.trim() ? sanitizePlainText(v, 120) : 'Production Full-Stack & AI Systems'
    ),
});

export const resumeBuildSchema = z.object({
  targetRole: z
    .string()
    .optional()
    .transform((v) => (typeof v === 'string' && v.trim() ? sanitizePlainText(v, 100) : undefined)),
  highlightNote: z
    .string()
    .optional()
    .transform((v) => (typeof v === 'string' && v.trim() ? sanitizePlainText(v, 400) : undefined)),
});

export const resumeReviewSchema = z.object({
  targetRole: z
    .string()
    .optional()
    .transform((v) =>
      typeof v === 'string' && v.trim() ? sanitizePlainText(v, 100) : 'Software Engineering Intern'
    ),
  resumeText: z
    .string()
    .transform((v) => v.replace(CONTROL_CHARS_RE, '').replace(HTML_TAG_RE, '').trim())
    .refine((v) => v.length >= 40, {
      message: 'Provide at least 40 characters of resume text or upload a text resume file.',
    })
    .refine((v) => v.length <= 6000, {
      message: 'Resume text exceeds the 6,000-character analysis limit.',
    }),
});

export const interviewQuestionsSchema = z.object({
  targetRole: z
    .string()
    .optional()
    .transform((v) => (typeof v === 'string' && v.trim() ? sanitizePlainText(v, 100) : 'Full-Stack AI Engineer')),
  focusArea: z
    .string()
    .optional()
    .transform((v) =>
      typeof v === 'string' && v.trim()
        ? sanitizePlainText(v, 200)
        : 'Full-stack architecture, React, and problem solving'
    ),
});

export const interviewEvaluateSchema = z.object({
  question: sanitizedString(5, 600, 'Please provide a valid interview question.'),
  answer: sanitizedString(20, 4000, 'Please write at least 20 characters for your interview answer.'),
  targetRole: z
    .string()
    .optional()
    .transform((v) => (typeof v === 'string' && v.trim() ? sanitizePlainText(v, 100) : 'Full-Stack AI Engineer')),
});

export const assistantMessageSchema = z.object({
  message: sanitizedString(2, 1500, 'Please enter a message between 2 and 1,500 characters.'),
});

export function parseBody<T>(schema: z.ZodType<T>, rawBody: unknown, res: Response): T | null {
  const result = schema.safeParse(rawBody ?? {});
  if (!result.success) {
    const firstIssue = result.error.issues[0];
    res.status(400).json({
      error: firstIssue?.message || 'Invalid request payload.',
    });
    return null;
  }
  return result.data;
}

export function parseSafeParam(value: string | undefined, res: Response, label = 'resource'): string | null {
  const result = safeIdSchema.safeParse(value);
  if (!result.success) {
    res.status(400).json({ error: `Invalid ${label} identifier.` });
    return null;
  }
  return result.data;
}
