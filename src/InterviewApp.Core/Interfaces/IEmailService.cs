using InterviewApp.Core.DTOs;

namespace InterviewApp.Core.Interfaces;

public interface IEmailService
{
    /// <summary>
    /// Send comprehensive assessment report to HR
    /// </summary>
    Task<bool> SendAssessmentReportAsync(string recipientEmail, ComprehensiveAssessmentDto assessment);
    
    /// <summary>
    /// Send interview completion notification
    /// </summary>
    Task<bool> SendInterviewCompletionNotificationAsync(string recipientEmail, InterviewSummaryDto interviewSummary);
    
    /// <summary>
    /// Send feedback confirmation to interviewer
    /// </summary>
    Task<bool> SendFeedbackConfirmationAsync(string recipientEmail, string candidateName, DateTime interviewDate);
    
    /// <summary>
    /// Test email configuration
    /// </summary>
    Task<bool> TestEmailConfigurationAsync();
    
    /// <summary>
    /// Send a generic email
    /// </summary>
    Task<bool> SendEmailAsync(string recipientEmail, string subject, string body);
}