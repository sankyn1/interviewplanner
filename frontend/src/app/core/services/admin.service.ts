import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiService } from './api.service';
import { 
  CreateQuestionRequest,
  UpdateQuestionRequest,
  QuestionFilters,
  AIProvidersResponse,
  CreateUserRequest,
  UpdateUserRequest,
  TechnologyData,
  UsersResponse,
  QuestionsResponse
} from '../models/admin.models';
import { PaginationParams } from '../models/common.models';
import { User } from '@core/models/auth.models';


@Injectable({
  providedIn: 'root'
})
export class AdminService {
  constructor(private apiService: ApiService) {}

  // AI Configuration Methods (align with backend AIController)
  getAIProviders(): Observable<AIProvidersResponse[]> {
    return this.apiService.get<AIProvidersResponse[]>('/ai/configurations');
  }

  configureAIProvider(request: AIProvidersResponse): Observable<AIProvidersResponse> {
    return this.apiService.post<AIProvidersResponse>('/ai/configure', request);
  }

  validateAIKey(provider: string, apiKey: string): Observable<{ isValid: boolean; provider: string }> {
    return this.apiService.post<{ isValid: boolean; provider: string }>('/ai/validate-key', { provider, apiKey });
  }

  toggleAIConfiguration(configurationId: string, isActive: boolean): Observable<{ success: boolean; configurationId: string; isActive: boolean }> {
    return this.apiService.put<{ success: boolean; configurationId: string; isActive: boolean }>(`/ai/configurations/${configurationId}/toggle`, { isActive });
  }

  deleteAIConfiguration(configurationId: string): Observable<{ success: boolean; configurationId: string }> {
    return this.apiService.delete<{ success: boolean; configurationId: string }>(`/ai/configurations/${configurationId}`);
  }

  // User Management Methods
  getUsers(params?: PaginationParams): Observable<UsersResponse> {
    const httpParams = params ? this.apiService.buildParams({
      pageNumber: params.pageNumber,
      pageSize: params.pageSize,
      search: params.searchTerm
    }) : undefined;
    return this.apiService.get<UsersResponse>('/user', { params: httpParams });
  }

  getUser(id: string): Observable<User> {
    return this.apiService.get<User>(`/user/${id}`);
  }

  createUser(request: CreateUserRequest): Observable<CreateUserRequest> {
    return this.apiService.post<CreateUserRequest>('/user', request);
  }

  updateUser(request: UpdateUserRequest & { id: string }): Observable<UpdateUserRequest> {
    // Backend expects full UpdateUserDto fields
    return this.apiService.put<UpdateUserRequest>(`/user/${request.id}`, {
      email: request.email!,
      firstName: request.firstName!,
      lastName: request.lastName!,
      role: request.role!
    });
  }

  deleteUser(id: string): Observable<any> {
    return this.apiService.delete<any>(`/user/${id}`);
  }

  setUserActivation(id: string, isActive: boolean): Observable<{ message: string }> {
    return this.apiService.put<{ message: string }>(`/user/${id}/activation`, { isActive });
  }

  changeUserPassword(id: string, newPassword: string): Observable<{ message: string }> {
    return this.apiService.put<{ message: string }>(`/user/${id}/password`, { newPassword });
  }

  // Question Bank Methods
  getQuestions(params?: PaginationParams & QuestionFilters): Observable<QuestionsResponse> {
    const httpParams = params ? this.apiService.buildParams({
      search: params.searchTerm,
      technology: params.technology,
      difficulty: params.difficulty,
      type: params.type,
      pageNumber: params.pageNumber,
      pageSize: params.pageSize
    }) : undefined;
    return this.apiService.get<QuestionsResponse>('/question', { params: httpParams });
  }

  getQuestion(id: string): Observable<QuestionsResponse> {
    return this.apiService.get<QuestionsResponse>(`/question/${id}`);
  }

  createQuestion(request: CreateQuestionRequest): Observable<CreateQuestionRequest> {
    // Map metadata object to string per backend DTO
    return this.apiService.post<CreateQuestionRequest>('/question', {
      technology: request.technology,
      difficulty: request.difficulty,
      type: request.type,
      questionText: request.questionText,
      answer: request.answer,
      metadata: request.metadata ? JSON.stringify(request.metadata) : ''
    });
  }

  updateQuestion(request: UpdateQuestionRequest): Observable<UpdateQuestionRequest> {
    return this.apiService.put<UpdateQuestionRequest>(`/question/${request.id}`, {
      technology: request.technology!,
      difficulty: request.difficulty!,
      type: request.type!,
      questionText: request.questionText!,
      answer: request.answer!,
      metadata: request.metadata ? JSON.stringify(request.metadata) : ''
    });
  }

  deleteQuestion(id: string): Observable<any> {
    return this.apiService.delete<any>(`/question/${id}`);
  }

  getTechnologies(): Observable<TechnologyData[]> {
    return this.apiService.get<TechnologyData[]>('/question/technologies');
  }

  // Analytics Methods
  // Note: Analytics endpoints not present in backend; stubbing via AI usage stats
  // getAIUsageAnalytics(startDate?: string, endDate?: string, provider?: string): Observable<AIUsageStats> {
  //   const params = this.apiService.buildParams({ provider, startDate, endDate });
  //   return this.apiService.get<AIUsageStats>('/ai/usage-stats', { params });
  // }
  resetUserPassword(id: string): Observable<{ message: string }> {
    return this.apiService.post<{ message: string }>(`/user/${id}/reset-password`, {});
  }
  deactivateUser(id: string): Observable<{ message: string }> {
    return this.apiService.put<{ message: string }>(`/user/${id}/deactivate`, {});
  }
  activateUser(id: string): Observable<{ message: string }> {
    return this.apiService.put<{ message: string }>(`/user/${id}/activate`, {});
  }
  bulkDeleteQuestions(ids: string[]): Observable<{ message: string }> {
    return this.apiService.post<{ message: string }>('/question/bulk-delete', { ids });
  }
  deleteAIProvider(id: string): Observable<{ message: string }> {
    return this.apiService.delete<{ message: string }>(`/ai/configurations/${id}`);
  }
}