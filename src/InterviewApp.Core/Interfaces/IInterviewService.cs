using InterviewApp.Core.DTOs;
using InterviewApp.Core.Entities;

namespace InterviewApp.Core.Interfaces;

public interface IInterviewService
{
    // Interview CRUD operations
    Task<InterviewDto> CreateInterviewAsync(CreateInterviewDto createDto, Guid hrId);
    Task<InterviewDto?> GetInterviewByIdAsync(Guid id);
    Task<InterviewDto> UpdateInterviewAsync(Guid id, UpdateInterviewDto updateDto, Guid userId);
    Task<bool> DeleteInterviewAsync(Guid id, Guid userId);
    Task<bool> CancelInterviewAsync(Guid id, Guid userId, string reason = "");
    
    // Interview retrieval and filtering
    Task<(List<InterviewListDto> interviews, int totalCount)> GetInterviewsAsync(InterviewFilterDto filter);
    Task<List<InterviewListDto>> GetInterviewsByHRAsync(Guid hrId, InterviewStatus? status = null);
    Task<List<InterviewListDto>> GetInterviewsByInterviewerAsync(Guid interviewerId, InterviewStatus? status = null);
    Task<List<InterviewListDto>> GetUpcomingInterviewsAsync(Guid userId, UserRole userRole);
    
    // Interview status management
    Task<bool> StartInterviewAsync(Guid interviewId, Guid userId);
    Task<bool> CompleteInterviewAsync(Guid interviewId, Guid userId);
    Task<bool> UpdateInterviewStatusAsync(Guid interviewId, InterviewStatus status, Guid userId);
    
    // Candidate data management
    Task<string> UploadResumeAsync(Guid interviewId, ResumeUploadDto resumeDto, Guid userId);
    Task<byte[]?> GetResumeAsync(Guid interviewId, Guid userId);
    Task<bool> UpdateCandidateDataAsync(Guid interviewId, string candidateName, string candidateEmail, Guid userId);
    
    // Meeting link management
    Task<string> GenerateMeetingLinkAsync(Guid interviewId);
    Task<string?> GetMeetingLinkAsync(Guid interviewId, Guid userId);
    
    // Validation and authorization
    Task<bool> CanUserAccessInterviewAsync(Guid interviewId, Guid userId, UserRole userRole);
    Task<bool> CanUserModifyInterviewAsync(Guid interviewId, Guid userId, UserRole userRole);
    
    // Notifications (for future implementation)
    Task SendInterviewNotificationAsync(Guid interviewId, string notificationType);
    Task SendInterviewReminderAsync(Guid interviewId);
}