import { User, UserRole } from './auth.models';
import { DifficultyLevel, QuestionType, PaginatedResponse } from './common.models';

// AI Configuration Models
export interface AIProvider {
  id: string;
  name: string;
  displayName: string;
  isActive: boolean;
  configuration: AIProviderConfig;
  dailyLimit: number;
  usageCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface AIProviderConfig {
  apiKey?: string;
  baseUrl?: string;
  model?: string;
  maxTokens?: number;
  temperature?: number;
  [key: string]: any;
}

export interface CreateAIProviderRequest {
  name: string;
  displayName: string;
  configuration: AIProviderConfig;
  dailyLimit: number;
  isActive: boolean;
}

export interface UpdateAIProviderRequest extends Partial<CreateAIProviderRequest> {
  id: string;
}

// User Management Models
export interface CreateUserRequest {
  email: string;
  firstName: string;
  lastName: string;
  role: UserRole;
  password: string;
}

export interface UpdateUserRequest {
  id: string;
  email?: string;
  firstName?: string;
  lastName?: string;
  role?: UserRole;
  isActive?: boolean;
}

export interface UserWithStats extends User {
  interviewsCount: number;
  lastLoginAt?: string;
  aiUsageCount: number;
}

// Question Bank Models
export interface Question {
  id: string;
  technology: string;
  difficulty: DifficultyLevel;
  type: QuestionType;
  questionText: string;
  answer: string;
  metadata?: QuestionMetadata;
  createdBy: string;
  createdByName: string;
  createdAt: string;
  updatedAt: string;
}

export interface QuestionMetadata {
  tags?: string[];
  estimatedTime?: number; // in minutes
  followUpQuestions?: string[];
  hints?: string[];
  [key: string]: any;
}

export interface CreateQuestionRequest {
  technology: string;
  difficulty: DifficultyLevel;
  type: QuestionType;
  questionText: string;
  answer: string;
  metadata?: QuestionMetadata;
}

export interface UpdateQuestionRequest extends Partial<CreateQuestionRequest> {
  id: string;
}

export interface QuestionFilters {
  technology?: string;
  difficulty?: DifficultyLevel;
  type?: QuestionType;
  createdBy?: string;
  searchTerm?: string;
}

// Analytics Models
export interface AnalyticsSummary {
  totalUsers: number;
  totalInterviews: number;
  totalQuestions: number;
  aiUsageCount: number;
  aiCostTotal: number;
  activeUsersCount: number;
}

export interface InterviewAnalytics {
  totalInterviews: number;
  completedInterviews: number;
  averageRating: number;
  interviewsByMonth: MonthlyData[];
  interviewsByRole: RoleData[];
  topTechnologies: TechnologyData[];
}

export interface AIUsageAnalytics {
  totalRequests: number;
  totalCost: number;
  requestsByProvider: ProviderUsageData[];
  costByProvider: ProviderCostData[];
  usageByMonth: MonthlyUsageData[];
  topUsers: UserUsageData[];
}

export interface UserAnalytics {
  totalUsers: number;
  activeUsers: number;
  usersByRole: RoleData[];
  newUsersByMonth: MonthlyData[];
  userActivity: UserActivityData[];
}

export interface MonthlyData {
  month: string;
  count: number;
}

export interface RoleData {
  role: UserRole;
  count: number;
}

export interface TechnologyData {
  technology: string;
  count: number;
}

export interface ProviderUsageData {
  provider: string;
  requests: number;
  successRate: number;
}

export interface ProviderCostData {
  provider: string;
  cost: number;
  percentage: number;
}

export interface MonthlyUsageData {
  month: string;
  requests: number;
  cost: number;
}

export interface UserUsageData {
  userId: string;
  userName: string;
  requests: number;
  cost: number;
}

export interface UserActivityData {
  userId: string;
  userName: string;
  lastLoginAt: string;
  interviewsCount: number;
  questionsCreated: number;
}

// API Response Types
export type AIProvidersResponse = PaginatedResponse<AIProvider>;
export type UsersResponse = PaginatedResponse<UserWithStats>;
export type QuestionsResponse = PaginatedResponse<Question>;