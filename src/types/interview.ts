export type InterviewRole =
  | '.NET Developer'
  | 'ASP.NET Core Developer'
  | 'C# Developer'
  | 'React Developer'
  | 'Full Stack Developer'
  | 'Azure Developer'
  | 'SQL Developer'
  | 'Software Engineer'
  | 'Custom role';

export type ExperienceLevel =
  | 'Fresher'
  | '1–2 years'
  | '3–5 years'
  | '5–8 years'
  | '8+ years';

export type InterviewType =
  | 'Technical Interview'
  | 'HR Interview'
  | 'Managerial Interview'
  | 'Scenario-Based Interview'
  | 'Mixed Interview';

export type DifficultyLevel = 'Easy' | 'Medium' | 'Hard';

export type DurationMinutes = 5 | 15 | 30 | 60;

export type ReadinessLevel = 'Ready' | 'Nearly Ready' | 'Needs Practice' | 'Foundational';

export type VoiceOrbState = 'idle' | 'connecting' | 'listening' | 'thinking' | 'speaking' | 'paused' | 'error';

export interface VoiceOption {
  id: string;
  displayName: string;
  description: string;
  gender?: string;
  languageCode?: string;
  accent?: string;
}

export interface ParsedResume {
  fileName: string;
  summary: string;
  yearsOfExperience?: string;
  skills: string[];
  experience: Array<{
    role: string;
    company: string;
    duration?: string;
    highlights: string[];
  }>;
  projects: Array<{
    name: string;
    techStack: string[];
    description: string;
  }>;
  tailoredQuestions: string[];
}

export interface InterviewConfig {
  role: InterviewRole;
  customRole: string;
  experienceLevel: ExperienceLevel;
  interviewType: InterviewType;
  difficulty: DifficultyLevel;
  durationMinutes: DurationMinutes;
  voiceName: string;
  topics: string[];
  resume: ParsedResume | null;
}

export interface TranscriptEntry {
  id: string;
  speaker: 'interviewer' | 'candidate';
  text: string;
  timestampSec: number;
}

export interface QuestionReview {
  question: string;
  candidateAnswer: string;
  score: number;
  evaluation: string;
  correctAnswer: string;
  explanation: string;
  topic: string;
}

export interface FeedbackReport {
  overallScore: number;
  technicalScore: number;
  communicationScore: number;
  accuracyScore: number;
  confidenceScore: number;
  confidenceEvidence: string;
  readiness: ReadinessLevel;
  readinessSummary: string;
  strengths: string[];
  weaknesses: string[];
  questionReviews: QuestionReview[];
  improvementAreas: string[];
  recommendedTopics: Array<{
    topic: string;
    reason: string;
    priority: 'High' | 'Medium' | 'Low';
  }>;
}

export interface SavedInterviewRecord {
  id: string;
  ownerId: string;
  role: string;
  experienceLevel: ExperienceLevel;
  interviewType: InterviewType;
  difficulty: DifficultyLevel;
  plannedDurationMin: number;
  actualDurationSec: number;
  voiceName: string;
  questionCount: number;
  topics: string[];
  resumeSummary: string;
  overallScore: number;
  technicalScore: number;
  communicationScore: number;
  accuracyScore: number;
  confidenceScore: number;
  readiness: ReadinessLevel;
  status: 'completed';
  feedback: FeedbackReport;
  transcript: TranscriptEntry[];
  createdAtMs: number;
}

export interface UserProfile {
  ownerId: string;
  displayName: string;
  email: string;
  preferredVoice: string;
  theme: 'dark' | 'light';
}

export type AppView = 'setup' | 'live' | 'feedback' | 'history';
