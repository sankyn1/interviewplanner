export interface ApiResponse<T = any> {
  data: T;
  message?: string;
  success: boolean;
  errors?: string[];
}

export interface PaginatedResponse<T = any> {
  items: T[];
  totalCount: number;
  pageNumber: number;
  pageSize: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPreviousPage: boolean;
}

export interface PaginationParams {
  pageNumber: number;
  pageSize: number;
  sortBy?: string;
  sortDirection?: 'asc' | 'desc';
  searchTerm?: string;
}

export interface SelectOption<T = any> {
  value: T;
  label: string;
  disabled?: boolean;
}

export interface FileUploadResult {
  fileName: string;
  fileUrl: string;
  fileSize: number;
  contentType: string;
  uploadedAt: string;
}

export type ExperienceLevel = 'Junior' | 'Mid' | 'Senior';
export type DifficultyLevel = 'Easy' | 'Medium' | 'Hard';
export type QuestionType = 'Technical' | 'Behavioral' | 'Coding';
export type InterviewStatus = 'Scheduled' | 'InProgress' | 'Completed' | 'Cancelled';
export type SessionStatus = 'Active' | 'Completed' | 'Failed';