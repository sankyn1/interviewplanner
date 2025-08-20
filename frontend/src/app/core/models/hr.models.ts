import { User } from './auth.models';
import { ExperienceLevel, InterviewStatus, PaginatedResponse, FileUploadResult } from './common.models';

// Interview Models
export interface Interview {
  id: string;
  hrId: string;
  interviewerId: string;
  candidateName: string;
  candidateEmail: string;
  candidateResume?: string;
  candidateResumeUrl?: string;
  requiredTechnologies: string[];
  experienceLevel: ExperienceLevel;
  scheduledAt: string;
  status: InterviewStatus;
  meetingLink: string;
  createdAt: string;
  updatedAt: string;
  
  // Navigation Properties
  hr?: User;
  interviewer?: User;
  session?: InterviewSession;
}

export interface InterviewSession {
  id: string;
  interviewId: string;
  startedAt: string;
  endedAt?: string;
  recordingUrl?: string;
  transcription?: string;
  aiGeneratedQuestions?: AIGeneratedQuestion[];
  databaseQuestionsUsed?: DatabaseQuestion[];
  status: 'Active' | 'Completed' | 'Failed';
  
  // Navigation Properties
  interview?: Interview;
  feedback?: Feedback;
}

export interface AIGeneratedQuestion {
  id: string;
  questionText: string;
  difficulty: 'Easy' | 'Medium' | 'Hard';
  type: 'Technical' | 'Behavioral' | 'Coding';
  technology: string;
  context?: string;
  generatedAt: string;
}

export interface DatabaseQuestion {
  id: string;
  questionText: string;
  answer: string;
  difficulty: 'Easy' | 'Medium' | 'Hard';
  type: 'Technical' | 'Behavioral' | 'Coding';
  technology: string;
  usedAt: string;
}

export interface Feedback {
  id: string;
  interviewSessionId: string;
  interviewerId: string;
  technicalRating: number; // 1-10
  communicationRating: number; // 1-10
  overallRating: number; // 1-10
  interviewerFeedback: string;
  aiAssessment?: AIAssessment;
  createdAt: string;
  
  // Navigation Properties
  interviewSession?: InterviewSession;
  interviewer?: User;
}

export interface AIAssessment {
  technicalSkills: SkillAssessment[];
  communicationSkills: CommunicationAssessment;
  overallRecommendation: 'StrongHire' | 'Hire' | 'NoHire' | 'StrongNoHire';
  summary: string;
  strengths: string[];
  areasForImprovement: string[];
  confidenceScore: number; // 0-1
}

export interface SkillAssessment {
  technology: string;
  proficiencyLevel: 'Beginner' | 'Intermediate' | 'Advanced' | 'Expert';
  score: number; // 1-10
  evidence: string[];
}

export interface CommunicationAssessment {
  clarity: number; // 1-10
  articulation: number; // 1-10
  responsiveness: number; // 1-10
  overallScore: number; // 1-10
  notes: string;
}

// Candidate Models
export interface Candidate {
  id: string;
  name: string;
  email: string;
  phone?: string;
  resumeUrl?: string;
  resumeFileName?: string;
  experienceLevel: ExperienceLevel;
  technologies: string[];
  notes?: string;
  createdAt: string;
  updatedAt: string;
  
  // Related interviews
  interviews?: Interview[];
}

// Request/Response Models
export interface CreateInterviewRequest {
  interviewerId: string;
  candidateName: string;
  candidateEmail: string;
  candidatePhone?: string;
  candidateResumeFile?: File;
  requiredTechnologies: string[];
  experienceLevel: ExperienceLevel;
  scheduledAt: string;
  notes?: string;
}

export interface UpdateInterviewRequest {
  id: string;
  interviewerId?: string;
  candidateName?: string;
  candidateEmail?: string;
  candidatePhone?: string;
  candidateResumeFile?: File;
  requiredTechnologies?: string[];
  experienceLevel?: ExperienceLevel;
  scheduledAt?: string;
  status?: InterviewStatus;
  notes?: string;
}

export interface CreateCandidateRequest {
  name: string;
  email: string;
  phone?: string;
  resumeFile?: File;
  experienceLevel: ExperienceLevel;
  technologies: string[];
  notes?: string;
}

export interface UpdateCandidateRequest {
  id: string;
  name?: string;
  email?: string;
  phone?: string;
  resumeFile?: File;
  experienceLevel?: ExperienceLevel;
  technologies?: string[];
  notes?: string;
}

export interface InterviewFilters {
  status?: InterviewStatus;
  interviewerId?: string;
  experienceLevel?: ExperienceLevel;
  technology?: string;
  dateFrom?: string;
  dateTo?: string;
  searchTerm?: string;
}

export interface CandidateFilters {
  experienceLevel?: ExperienceLevel;
  technology?: string;
  searchTerm?: string;
}

export interface FeedbackFilters {
  interviewerId?: string;
  dateFrom?: string;
  dateTo?: string;
  minRating?: number;
  maxRating?: number;
  searchTerm?: string;
}

// Calendar Models
export interface CalendarEvent {
  id: string;
  title: string;
  start: Date;
  end: Date;
  color?: string;
  interview?: Interview;
}

export interface TimeSlot {
  start: string;
  end: string;
  available: boolean;
  interviewerId?: string;
}

// Statistics Models
export interface HRDashboardStats {
  totalInterviews: number;
  scheduledInterviews: number;
  completedInterviews: number;
  averageRating: number;
  upcomingInterviews: Interview[];
  recentFeedback: Feedback[];
  interviewsByStatus: StatusCount[];
  interviewsByMonth: MonthlyCount[];
}

export interface StatusCount {
  status: InterviewStatus;
  count: number;
}

export interface MonthlyCount {
  month: string;
  count: number;
}

// API Response Types
export type InterviewsResponse = PaginatedResponse<Interview>;
export type CandidatesResponse = PaginatedResponse<Candidate>;
export type FeedbackResponse = PaginatedResponse<Feedback>;
export type InterviewersResponse = PaginatedResponse<User>;