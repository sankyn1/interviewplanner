import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiService } from './api.service';
import { 
  Interview,
  CreateInterviewRequest,
  UpdateInterviewRequest,
  InterviewsResponse,
  InterviewFilters,
  Candidate,
  CreateCandidateRequest,
  UpdateCandidateRequest,
  CandidatesResponse,
  CandidateFilters,
  Feedback,
  FeedbackResponse,
  FeedbackFilters,
  HRDashboardStats,
  TimeSlot,
  InterviewersResponse
} from '../models/hr.models';
import { ApiResponse, PaginationParams, FileUploadResult } from '../models/common.models';
import { User } from '../models/auth.models';

@Injectable({
  providedIn: 'root'
})
export class HRService {
  constructor(private apiService: ApiService) {}

  // Dashboard Methods
  getDashboardStats(): Observable<ApiResponse<HRDashboardStats>> {
    return this.apiService.get<ApiResponse<HRDashboardStats>>('/hr/dashboard/stats');
  }

  // Interview Management Methods
  getInterviews(params?: PaginationParams & InterviewFilters): Observable<any> {
    const httpParams = params ? this.apiService.buildParams({
      status: params.status,
      interviewerId: params.interviewerId,
      experienceLevel: params.experienceLevel,
      technology: params.technology,
      dateFrom: params.dateFrom,
      dateTo: params.dateTo,
      search: params.searchTerm,
      page: params.pageNumber,
      pageSize: params.pageSize
    }) : undefined;
    return this.apiService.get<any>('/interview', { params: httpParams });
  }

  getInterview(id: string): Observable<ApiResponse<Interview>> {
    return this.apiService.get<ApiResponse<Interview>>(`/interview/${id}`);
  }

  createInterview(request: CreateInterviewRequest): Observable<Interview> {
    // Backend expects JSON body for create
    return this.apiService.post<Interview>('/interview', {
      interviewerId: request.interviewerId,
      candidateName: request.candidateName,
      candidateEmail: request.candidateEmail,
      requiredTechnologies: request.requiredTechnologies,
      experienceLevel: request.experienceLevel,
      scheduledAt: request.scheduledAt,
      notes: request.notes
    });
  }

  updateInterview(request: UpdateInterviewRequest): Observable<Interview> {
    return this.apiService.put<Interview>(`/interview/${request.id}`, request);
  }

  deleteInterview(id: string): Observable<ApiResponse<void>> {
    return this.apiService.delete<ApiResponse<void>>(`/interview/${id}`);
  }

  cancelInterview(id: string, reason?: string): Observable<any> {
    return this.apiService.post<any>(`/interview/${id}/cancel`, { reason });
  }

  // No explicit reschedule endpoint in backend; use update
  rescheduleInterview(id: string, newDateTime: string): Observable<Interview> {
    return this.apiService.put<Interview>(`/interview/${id}`, { scheduledAt: newDateTime });
  }

  // Candidate Management Methods
  getCandidates(params?: PaginationParams & CandidateFilters): Observable<ApiResponse<CandidatesResponse>> {
    const httpParams = params ? this.apiService.buildParams(params) : undefined;
    return this.apiService.get<ApiResponse<CandidatesResponse>>('/candidates', { params: httpParams });
  }

  getCandidate(id: string): Observable<ApiResponse<Candidate>> {
    return this.apiService.get<ApiResponse<Candidate>>(`/hr/candidates/${id}`);
  }

  createCandidate(request: CreateCandidateRequest): Observable<ApiResponse<Candidate>> {
    const formData = this.buildCandidateFormData(request);
    return this.apiService.post<ApiResponse<Candidate>>('/hr/candidates', formData);
  }

  updateCandidate(request: UpdateCandidateRequest): Observable<ApiResponse<Candidate>> {
    const formData = this.buildCandidateFormData(request);
    return this.apiService.put<ApiResponse<Candidate>>(`/hr/candidates/${request.id}`, formData);
  }

  deleteCandidate(id: string): Observable<ApiResponse<void>> {
    return this.apiService.delete<ApiResponse<void>>(`/hr/candidates/${id}`);
  }

  uploadCandidateResume(candidateId: string, file: File): Observable<ApiResponse<FileUploadResult>> {
    const formData = new FormData();
    formData.append('resume', file);
    return this.apiService.post<ApiResponse<FileUploadResult>>(`/hr/candidates/${candidateId}/resume`, formData);
  }

  downloadCandidateResume(candidateId: string): Observable<Blob> {
    return this.apiService.getBlob(`/hr/candidates/${candidateId}/resume/download`);
  }

  // Feedback and Reports Methods
  getFeedback(params?: PaginationParams & FeedbackFilters): Observable<ApiResponse<FeedbackResponse>> {
    const httpParams = params ? this.apiService.buildParams(params) : undefined;
    return this.apiService.get<ApiResponse<FeedbackResponse>>('/hr/feedback', { params: httpParams });
  }

  // Align with FeedbackController
  getFeedbackByInterviewSession(sessionId: string): Observable<Feedback> {
    return this.apiService.get<Feedback>(`/feedback/session/${sessionId}`);
  }

  // Not available in backend; placeholder removed

  // Interviewer Management Methods
  getInterviewers(): Observable<User[]> {
    // Backend expects role name, not numeric
    return this.apiService.get<User[]>('/user/by-role/Interviewer');
  }

  getInterviewerAvailability(interviewerId: string, date: string): Observable<ApiResponse<TimeSlot[]>> {
    const params = this.apiService.buildParams({ date });
    return this.apiService.get<ApiResponse<TimeSlot[]>>(`/hr/interviewer/${interviewerId}/availability`, { params });
  }

  // Utility Methods
  getTechnologies(): Observable<ApiResponse<string[]>> {
    return this.apiService.get<ApiResponse<string[]>>('/hr/technologies');
  }

  validateInterviewTime(interviewerId: string, scheduledAt: string): Observable<ApiResponse<{ isAvailable: boolean; conflicts?: Interview[] }>> {
    const params = this.apiService.buildParams({ interviewerId, scheduledAt });
    return this.apiService.get<ApiResponse<{ isAvailable: boolean; conflicts?: Interview[] }>>('/hr/validate-time', { params });
  }

  sendInterviewInvitation(interviewId: string): Observable<ApiResponse<void>> {
    return this.apiService.post<ApiResponse<void>>(`/interview/${interviewId}/send-invitation`, {});
  }

  // Private helper methods
  private buildInterviewFormData(request: CreateInterviewRequest | UpdateInterviewRequest): FormData {
    const formData = new FormData();
    
    Object.keys(request).forEach(key => {
      const value = (request as any)[key];
      if (value !== undefined && value !== null) {
        if (key === 'candidateResumeFile' && value instanceof File) {
          formData.append('candidateResume', value);
        } else if (key === 'requiredTechnologies' && Array.isArray(value)) {
          value.forEach((tech, index) => {
            formData.append(`requiredTechnologies[${index}]`, tech);
          });
        } else if (key !== 'candidateResumeFile') {
          formData.append(key, typeof value === 'object' ? JSON.stringify(value) : value.toString());
        }
      }
    });
    
    return formData;
  }

  private buildCandidateFormData(request: CreateCandidateRequest | UpdateCandidateRequest): FormData {
    const formData = new FormData();
    
    Object.keys(request).forEach(key => {
      const value = (request as any)[key];
      if (value !== undefined && value !== null) {
        if (key === 'resumeFile' && value instanceof File) {
          formData.append('resume', value);
        } else if (key === 'technologies' && Array.isArray(value)) {
          value.forEach((tech, index) => {
            formData.append(`technologies[${index}]`, tech);
          });
        } else if (key !== 'resumeFile') {
          formData.append(key, typeof value === 'object' ? JSON.stringify(value) : value.toString());
        }
      }
    });
    
    return formData;
  }
}