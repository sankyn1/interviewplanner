using System.Net;
using System.Net.Mail;
using System.Text;
using InterviewApp.Core.DTOs;
using InterviewApp.Core.Interfaces;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Logging;

namespace InterviewApp.Infrastructure.Services;

public class EmailService : IEmailService
{
    private readonly IConfiguration _configuration;
    private readonly ILogger<EmailService> _logger;
    private readonly SmtpClient _smtpClient;

    public EmailService(IConfiguration configuration, ILogger<EmailService> logger)
    {
        _configuration = configuration;
        _logger = logger;
        
        // Configure SMTP client
        _smtpClient = new SmtpClient
        {
            Host = _configuration["Email:SmtpHost"] ?? "smtp.gmail.com",
            Port = int.Parse(_configuration["Email:SmtpPort"] ?? "587"),
            EnableSsl = bool.Parse(_configuration["Email:EnableSsl"] ?? "true"),
            Credentials = new NetworkCredential(
                _configuration["Email:Username"],
                _configuration["Email:Password"]
            )
        };
    }

    public async Task<bool> SendAssessmentReportAsync(string recipientEmail, ComprehensiveAssessmentDto assessment)
    {
        try
        {
            var subject = $"Interview Assessment Report - {assessment.InterviewSummary.CandidateName}";
            var body = GenerateAssessmentReportHtml(assessment);

            var mailMessage = new MailMessage
            {
                From = new MailAddress(_configuration["Email:FromAddress"] ?? "noreply@interviewapp.com", "Interview App"),
                Subject = subject,
                Body = body,
                IsBodyHtml = true
            };

            mailMessage.To.Add(recipientEmail);

            await _smtpClient.SendMailAsync(mailMessage);
            
            _logger.LogInformation("Assessment report sent successfully to {Email} for candidate {Candidate}", 
                recipientEmail, assessment.InterviewSummary.CandidateName);
            
            return true;
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Failed to send assessment report to {Email}", recipientEmail);
            return false;
        }
    }

    public async Task<bool> SendInterviewCompletionNotificationAsync(string recipientEmail, InterviewSummaryDto interviewSummary)
    {
        try
        {
            var subject = $"Interview Completed - {interviewSummary.CandidateName}";
            var body = GenerateCompletionNotificationHtml(interviewSummary);

            var mailMessage = new MailMessage
            {
                From = new MailAddress(_configuration["Email:FromAddress"] ?? "noreply@interviewapp.com", "Interview App"),
                Subject = subject,
                Body = body,
                IsBodyHtml = true
            };

            mailMessage.To.Add(recipientEmail);

            await _smtpClient.SendMailAsync(mailMessage);
            
            _logger.LogInformation("Interview completion notification sent to {Email} for candidate {Candidate}", 
                recipientEmail, interviewSummary.CandidateName);
            
            return true;
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Failed to send completion notification to {Email}", recipientEmail);
            return false;
        }
    }

    public async Task<bool> SendFeedbackConfirmationAsync(string recipientEmail, string candidateName, DateTime interviewDate)
    {
        try
        {
            var subject = $"Feedback Submitted - {candidateName}";
            var body = GenerateFeedbackConfirmationHtml(candidateName, interviewDate);

            var mailMessage = new MailMessage
            {
                From = new MailAddress(_configuration["Email:FromAddress"] ?? "noreply@interviewapp.com", "Interview App"),
                Subject = subject,
                Body = body,
                IsBodyHtml = true
            };

            mailMessage.To.Add(recipientEmail);

            await _smtpClient.SendMailAsync(mailMessage);
            
            _logger.LogInformation("Feedback confirmation sent to {Email} for candidate {Candidate}", 
                recipientEmail, candidateName);
            
            return true;
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Failed to send feedback confirmation to {Email}", recipientEmail);
            return false;
        }
    }

    public async Task<bool> TestEmailConfigurationAsync()
    {
        try
        {
            var testEmail = _configuration["Email:TestRecipient"] ?? _configuration["Email:FromAddress"];
            if (string.IsNullOrEmpty(testEmail))
            {
                _logger.LogWarning("No test email configured");
                return false;
            }

            var mailMessage = new MailMessage
            {
                From = new MailAddress(_configuration["Email:FromAddress"] ?? "noreply@interviewapp.com", "Interview App"),
                Subject = "Email Configuration Test",
                Body = "<h2>Email Configuration Test</h2><p>This is a test email to verify email configuration is working correctly.</p>",
                IsBodyHtml = true
            };

            mailMessage.To.Add(testEmail);

            await _smtpClient.SendMailAsync(mailMessage);
            
            _logger.LogInformation("Test email sent successfully to {Email}", testEmail);
            return true;
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Email configuration test failed");
            return false;
        }
    }

    private string GenerateAssessmentReportHtml(ComprehensiveAssessmentDto assessment)
    {
        var html = new StringBuilder();
        
        html.AppendLine("<!DOCTYPE html>");
        html.AppendLine("<html><head><style>");
        html.AppendLine("body { font-family: Arial, sans-serif; margin: 20px; }");
        html.AppendLine(".header { background-color: #f8f9fa; padding: 20px; border-radius: 5px; margin-bottom: 20px; }");
        html.AppendLine(".section { margin-bottom: 20px; padding: 15px; border: 1px solid #dee2e6; border-radius: 5px; }");
        html.AppendLine(".score { font-weight: bold; color: #007bff; }");
        html.AppendLine(".rating { display: inline-block; margin-right: 20px; }");
        html.AppendLine(".highlight { background-color: #d4edda; padding: 10px; border-radius: 3px; margin: 5px 0; }");
        html.AppendLine(".concern { background-color: #f8d7da; padding: 10px; border-radius: 3px; margin: 5px 0; }");
        html.AppendLine("</style></head><body>");

        // Header
        html.AppendLine("<div class='header'>");
        html.AppendLine($"<h1>Interview Assessment Report</h1>");
        html.AppendLine($"<h2>Candidate: {assessment.InterviewSummary.CandidateName}</h2>");
        html.AppendLine($"<p><strong>Interview Date:</strong> {assessment.InterviewSummary.InterviewDate:MMM dd, yyyy}</p>");
        html.AppendLine($"<p><strong>Duration:</strong> {assessment.InterviewSummary.Duration.TotalMinutes:F0} minutes</p>");
        html.AppendLine($"<p><strong>Technologies:</strong> {string.Join(", ", assessment.InterviewSummary.Technologies)}</p>");
        html.AppendLine("</div>");

        // Overall Scores
        html.AppendLine("<div class='section'>");
        html.AppendLine("<h3>Overall Assessment</h3>");
        html.AppendLine($"<div class='rating'><strong>Composite Score:</strong> <span class='score'>{assessment.CompositeScore}/10</span></div>");
        html.AppendLine($"<div class='rating'><strong>Recommendation:</strong> <span class='score'>{assessment.FinalRecommendation}</span></div>");
        html.AppendLine("</div>");

        // Interviewer Feedback
        html.AppendLine("<div class='section'>");
        html.AppendLine("<h3>Interviewer Assessment</h3>");
        html.AppendLine($"<div class='rating'><strong>Technical:</strong> <span class='score'>{assessment.InterviewerFeedback.TechnicalRating}/10</span></div>");
        html.AppendLine($"<div class='rating'><strong>Communication:</strong> <span class='score'>{assessment.InterviewerFeedback.CommunicationRating}/10</span></div>");
        html.AppendLine($"<div class='rating'><strong>Overall:</strong> <span class='score'>{assessment.InterviewerFeedback.OverallRating}/10</span></div>");
        html.AppendLine($"<p><strong>Feedback:</strong> {assessment.InterviewerFeedback.InterviewerFeedback}</p>");
        html.AppendLine("</div>");

        // AI Assessment
        if (assessment.AIAssessment != null)
        {
            html.AppendLine("<div class='section'>");
            html.AppendLine("<h3>AI Analysis</h3>");
            html.AppendLine($"<div class='rating'><strong>Technical:</strong> <span class='score'>{assessment.AIAssessment.TechnicalScore}/10</span></div>");
            html.AppendLine($"<div class='rating'><strong>Communication:</strong> <span class='score'>{assessment.AIAssessment.CommunicationScore}/10</span></div>");
            html.AppendLine($"<div class='rating'><strong>Problem Solving:</strong> <span class='score'>{assessment.AIAssessment.ProblemSolvingScore}/10</span></div>");
            html.AppendLine($"<p><strong>Technical Feedback:</strong> {assessment.AIAssessment.TechnicalFeedback}</p>");
            html.AppendLine($"<p><strong>Communication Feedback:</strong> {assessment.AIAssessment.CommunicationFeedback}</p>");
            html.AppendLine($"<p><strong>Strengths:</strong> {assessment.AIAssessment.StrengthsIdentified}</p>");
            html.AppendLine($"<p><strong>Areas for Improvement:</strong> {assessment.AIAssessment.AreasForImprovement}</p>");
            html.AppendLine("</div>");
        }

        // Key Highlights
        if (assessment.KeyHighlights.Any())
        {
            html.AppendLine("<div class='section'>");
            html.AppendLine("<h3>Key Highlights</h3>");
            foreach (var highlight in assessment.KeyHighlights)
            {
                html.AppendLine($"<div class='highlight'>✓ {highlight}</div>");
            }
            html.AppendLine("</div>");
        }

        // Concern Areas
        if (assessment.ConcernAreas.Any())
        {
            html.AppendLine("<div class='section'>");
            html.AppendLine("<h3>Areas of Concern</h3>");
            foreach (var concern in assessment.ConcernAreas)
            {
                html.AppendLine($"<div class='concern'>⚠ {concern}</div>");
            }
            html.AppendLine("</div>");
        }

        html.AppendLine("</body></html>");
        
        return html.ToString();
    }

    private string GenerateCompletionNotificationHtml(InterviewSummaryDto summary)
    {
        return $@"
            <!DOCTYPE html>
            <html>
            <head>
                <style>
                    body {{ font-family: Arial, sans-serif; margin: 20px; }}
                    .header {{ background-color: #f8f9fa; padding: 20px; border-radius: 5px; }}
                </style>
            </head>
            <body>
                <div class='header'>
                    <h2>Interview Completed</h2>
                    <p><strong>Candidate:</strong> {summary.CandidateName}</p>
                    <p><strong>Date:</strong> {summary.InterviewDate:MMM dd, yyyy}</p>
                    <p><strong>Duration:</strong> {summary.Duration.TotalMinutes:F0} minutes</p>
                    <p><strong>Technologies:</strong> {string.Join(", ", summary.Technologies)}</p>
                </div>
                <p>The interview has been completed. The assessment report will be sent once the interviewer submits their feedback.</p>
            </body>
            </html>";
    }

    private string GenerateFeedbackConfirmationHtml(string candidateName, DateTime interviewDate)
    {
        return $@"
            <!DOCTYPE html>
            <html>
            <head>
                <style>
                    body {{ font-family: Arial, sans-serif; margin: 20px; }}
                    .header {{ background-color: #d4edda; padding: 20px; border-radius: 5px; }}
                </style>
            </head>
            <body>
                <div class='header'>
                    <h2>Feedback Submitted Successfully</h2>
                    <p><strong>Candidate:</strong> {candidateName}</p>
                    <p><strong>Interview Date:</strong> {interviewDate:MMM dd, yyyy}</p>
                </div>
                <p>Thank you for submitting your feedback. The comprehensive assessment report has been generated and sent to the HR team.</p>
            </body>
            </html>";
    }

    public async Task<bool> SendEmailAsync(string recipientEmail, string subject, string body)
    {
        try
        {
            var mailMessage = new MailMessage
            {
                From = new MailAddress(_configuration["Email:FromAddress"] ?? "noreply@interviewapp.com", "Interview App"),
                Subject = subject,
                Body = body,
                IsBodyHtml = body.Contains("<html>") || body.Contains("<div>") || body.Contains("<p>")
            };

            mailMessage.To.Add(recipientEmail);

            await _smtpClient.SendMailAsync(mailMessage);
            
            _logger.LogInformation("Email sent successfully to {Email} with subject: {Subject}", recipientEmail, subject);
            return true;
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Failed to send email to {Email} with subject: {Subject}", recipientEmail, subject);
            return false;
        }
    }

    public void Dispose()
    {
        _smtpClient?.Dispose();
    }
}