using InterviewApp.Core.DTOs;

namespace InterviewApp.Core.Interfaces;

public interface IFeedbackService
{
    /// <summary>
    /// Submit interviewer feedback for an interview session
    /// </summary>
    Task<FeedbackResponseDto> SubmitFeedbackAsync(Guid interviewSessionId, Guid interviewerId, FeedbackSubmissionDto feedbackDto);
    
    /// <summary>
    /// Generate AI assessment from interview transcription
    /// </summary>
    Task<AIAssessment> GenerateAIAssessmentAsync(Guid interviewSessionId);
    
    /// <summary>
    /// Get feedback for a specific interview session
    /// </summary>
    Task<FeedbackResponseDto?> GetFeedbackAsync(Guid interviewSessionId);
    
    /// <summary>
    /// Generate comprehensive assessment report
    /// </summary>
    Task<ComprehensiveAssessmentDto> GenerateComprehensiveAssessmentAsync(Guid interviewSessionId);
    
    /// <summary>
    /// Send assessment report to HR via email
    /// </summary>
    Task<bool> SendAssessmentToHRAsync(Guid interviewSessionId);
    
    /// <summary>
    /// Get all feedback for interviews conducted by a specific interviewer
    /// </summary>
    Task<List<FeedbackResponseDto>> GetInterviewerFeedbackHistoryAsync(Guid interviewerId, int page = 1, int pageSize = 10);
    
    /// <summary>
    /// Get all feedback for interviews scheduled by a specific HR
    /// </summary>
    Task<List<FeedbackResponseDto>> GetHRFeedbackHistoryAsync(Guid hrId, int page = 1, int pageSize = 10);
}