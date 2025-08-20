using InterviewApp.Core.DTOs;
using InterviewApp.Core.Entities;
using InterviewApp.Core.Interfaces;
using InterviewApp.Infrastructure.Data;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;

namespace InterviewApp.Infrastructure.Services;

public class FeedbackService : IFeedbackService
{
    private readonly ApplicationDbContext _context;
    private readonly IAIService _aiService;
    private readonly IEmailService _emailService;
    private readonly ILogger<FeedbackService> _logger;

    public FeedbackService(
        ApplicationDbContext context,
        IAIService aiService,
        IEmailService emailService,
        ILogger<FeedbackService> logger)
    {
        _context = context;
        _aiService = aiService;
        _emailService = emailService;
        _logger = logger;
    }

    public async Task<FeedbackResponseDto> SubmitFeedbackAsync(Guid interviewSessionId, Guid interviewerId, FeedbackSubmissionDto feedbackDto)
    {
        try
        {
            // Check if feedback already exists
            var existingFeedback = await _context.Feedbacks
                .FirstOrDefaultAsync(f => f.InterviewSessionId == interviewSessionId);

            if (existingFeedback != null)
            {
                throw new InvalidOperationException("Feedback has already been submitted for this interview session");
            }

            // Verify the interview session exists and interviewer has access
            var session = await _context.InterviewSessions
                .Include(s => s.Interview)
                .ThenInclude(i => i.Interviewer)
                .Include(s => s.Interview)
                .ThenInclude(i => i.HR)
                .FirstOrDefaultAsync(s => s.Id == interviewSessionId);

            if (session == null)
            {
                throw new ArgumentException("Interview session not found");
            }

            if (session.Interview.InterviewerId != interviewerId)
            {
                throw new UnauthorizedAccessException("Interviewer does not have access to this interview session");
            }

            // Generate AI assessment
            var aiAssessment = await GenerateAIAssessmentAsync(interviewSessionId);

            // Create feedback entity
            var feedback = new Feedback
            {
                Id = Guid.NewGuid(),
                InterviewSessionId = interviewSessionId,
                InterviewerId = interviewerId,
                TechnicalRating = feedbackDto.TechnicalRating,
                CommunicationRating = feedbackDto.CommunicationRating,
                OverallRating = feedbackDto.OverallRating,
                InterviewerFeedback = feedbackDto.InterviewerFeedback,
                AIAssessment = System.Text.Json.JsonSerializer.Serialize(aiAssessment),
                CreatedAt = DateTime.UtcNow
            };

            _context.Feedbacks.Add(feedback);
            await _context.SaveChangesAsync();

            // Generate comprehensive assessment
            var comprehensiveAssessment = await GenerateComprehensiveAssessmentAsync(interviewSessionId);

            // Send assessment to HR
            await SendAssessmentToHRAsync(interviewSessionId);

            // Send confirmation to interviewer
            await _emailService.SendFeedbackConfirmationAsync(
                session.Interview.Interviewer.Email!,
                session.Interview.CandidateName,
                session.Interview.ScheduledAt);

            _logger.LogInformation("Feedback submitted successfully for interview session {SessionId}", interviewSessionId);

            return new FeedbackResponseDto
            {
                Id = feedback.Id,
                InterviewSessionId = feedback.InterviewSessionId,
                InterviewerId = feedback.InterviewerId,
                InterviewerName = $"{session.Interview.Interviewer.FirstName} {session.Interview.Interviewer.LastName}",
                TechnicalRating = feedback.TechnicalRating,
                CommunicationRating = feedback.CommunicationRating,
                OverallRating = feedback.OverallRating,
                InterviewerFeedback = feedback.InterviewerFeedback,
                AIAssessment = aiAssessment,
                CreatedAt = feedback.CreatedAt
            };
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error submitting feedback for interview session {SessionId}", interviewSessionId);
            throw;
        }
    }

    public async Task<AIAssessment> GenerateAIAssessmentAsync(Guid interviewSessionId)
    {
        try
        {
            var session = await _context.InterviewSessions
                .Include(s => s.Interview)
                .FirstOrDefaultAsync(s => s.Id == interviewSessionId);

            if (session == null)
            {
                throw new ArgumentException("Interview session not found");
            }

            if (string.IsNullOrEmpty(session.Transcription))
            {
                throw new InvalidOperationException("No transcription available for AI assessment");
            }

            // Parse questions used during interview
            var questionsAsked = new List<QuestionDetailsDto>();
            if (!string.IsNullOrEmpty(session.AIGeneratedQuestions))
            {
                var aiQuestions = System.Text.Json.JsonSerializer.Deserialize<List<QuestionDetailsDto>>(session.AIGeneratedQuestions);
                if (aiQuestions != null) questionsAsked.AddRange(aiQuestions);
            }
            if (!string.IsNullOrEmpty(session.DatabaseQuestionsUsed))
            {
                var dbQuestions = System.Text.Json.JsonSerializer.Deserialize<List<QuestionDetailsDto>>(session.DatabaseQuestionsUsed);
                if (dbQuestions != null) questionsAsked.AddRange(dbQuestions);
            }

            var assessmentContext = new AssessmentContext
            {
                CandidateName = session.Interview.CandidateName,
                Technologies = session.Interview.RequiredTechnologies,
                ExperienceLevel = session.Interview.ExperienceLevel.ToString(),
                QuestionsAsked = questionsAsked,
                InterviewDuration = session.EndedAt.HasValue ? session.EndedAt.Value - session.StartedAt : TimeSpan.Zero
            };

            var aiAssessmentResponse = await _aiService.AssessCandidateAsync(session.Transcription, assessmentContext, session.Interview.InterviewerId);
            var aiAssessment = aiAssessmentResponse.Data ?? new AIAssessment();
            
            _logger.LogInformation("AI assessment generated for interview session {SessionId}", interviewSessionId);
            
            return aiAssessment;
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error generating AI assessment for interview session {SessionId}", interviewSessionId);
            throw;
        }
    }

    public async Task<FeedbackResponseDto?> GetFeedbackAsync(Guid interviewSessionId)
    {
        try
        {
            var feedback = await _context.Feedbacks
                .Include(f => f.InterviewSession)
                .ThenInclude(s => s.Interview)
                .ThenInclude(i => i.Interviewer)
                .FirstOrDefaultAsync(f => f.InterviewSessionId == interviewSessionId);

            if (feedback == null)
            {
                return null;
            }

            var aiAssessment = !string.IsNullOrEmpty(feedback.AIAssessment) 
                ? System.Text.Json.JsonSerializer.Deserialize<AIAssessment>(feedback.AIAssessment)
                : null;

            return new FeedbackResponseDto
            {
                Id = feedback.Id,
                InterviewSessionId = feedback.InterviewSessionId,
                InterviewerId = feedback.InterviewerId,
                InterviewerName = $"{feedback.InterviewSession.Interview.Interviewer.FirstName} {feedback.InterviewSession.Interview.Interviewer.LastName}",
                TechnicalRating = feedback.TechnicalRating,
                CommunicationRating = feedback.CommunicationRating,
                OverallRating = feedback.OverallRating,
                InterviewerFeedback = feedback.InterviewerFeedback,
                AIAssessment = aiAssessment,
                CreatedAt = feedback.CreatedAt
            };
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error retrieving feedback for interview session {SessionId}", interviewSessionId);
            throw;
        }
    }

    public async Task<ComprehensiveAssessmentDto> GenerateComprehensiveAssessmentAsync(Guid interviewSessionId)
    {
        try
        {
            var session = await _context.InterviewSessions
                .Include(s => s.Interview)
                .ThenInclude(i => i.HR)
                .Include(s => s.Interview)
                .ThenInclude(i => i.Interviewer)
                .Include(s => s.Feedback)
                .FirstOrDefaultAsync(s => s.Id == interviewSessionId);

            if (session == null)
            {
                throw new ArgumentException("Interview session not found");
            }

            if (session.Feedback == null)
            {
                throw new InvalidOperationException("No feedback available for this interview session");
            }

            var interviewSummary = new InterviewSummaryDto
            {
                InterviewId = session.Interview.Id,
                CandidateName = session.Interview.CandidateName,
                CandidateEmail = session.Interview.CandidateEmail,
                Technologies = session.Interview.RequiredTechnologies,
                ExperienceLevel = session.Interview.ExperienceLevel.ToString(),
                InterviewDate = session.Interview.ScheduledAt,
                Duration = session.EndedAt.HasValue ? session.EndedAt.Value - session.StartedAt : TimeSpan.Zero,
                HRName = $"{session.Interview.HR.FirstName} {session.Interview.HR.LastName}",
                HREmail = session.Interview.HR.Email!
            };

            var feedbackResponse = new FeedbackResponseDto
            {
                Id = session.Feedback.Id,
                InterviewSessionId = session.Feedback.InterviewSessionId,
                InterviewerId = session.Feedback.InterviewerId,
                InterviewerName = $"{session.Interview.Interviewer.FirstName} {session.Interview.Interviewer.LastName}",
                TechnicalRating = session.Feedback.TechnicalRating,
                CommunicationRating = session.Feedback.CommunicationRating,
                OverallRating = session.Feedback.OverallRating,
                InterviewerFeedback = session.Feedback.InterviewerFeedback,
                CreatedAt = session.Feedback.CreatedAt
            };

            var aiAssessment = !string.IsNullOrEmpty(session.Feedback.AIAssessment)
                ? System.Text.Json.JsonSerializer.Deserialize<AIAssessment>(session.Feedback.AIAssessment)
                : new AIAssessment();

            // Calculate composite score
            var compositeScore = CalculateCompositeScore(feedbackResponse, aiAssessment);

            // Generate final recommendation
            var finalRecommendation = GenerateFinalRecommendation(compositeScore, feedbackResponse, aiAssessment);

            // Extract key highlights and concerns
            var (highlights, concerns) = ExtractHighlightsAndConcerns(feedbackResponse, aiAssessment);

            return new ComprehensiveAssessmentDto
            {
                InterviewSummary = interviewSummary,
                InterviewerFeedback = feedbackResponse,
                AIAssessment = aiAssessment,
                FinalRecommendation = finalRecommendation,
                CompositeScore = compositeScore,
                KeyHighlights = highlights,
                ConcernAreas = concerns
            };
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error generating comprehensive assessment for interview session {SessionId}", interviewSessionId);
            throw;
        }
    }

    public async Task<bool> SendAssessmentToHRAsync(Guid interviewSessionId)
    {
        try
        {
            var comprehensiveAssessment = await GenerateComprehensiveAssessmentAsync(interviewSessionId);
            
            var success = await _emailService.SendAssessmentReportAsync(
                comprehensiveAssessment.InterviewSummary.HREmail,
                comprehensiveAssessment);

            if (success)
            {
                _logger.LogInformation("Assessment report sent to HR {HREmail} for interview session {SessionId}", 
                    comprehensiveAssessment.InterviewSummary.HREmail, interviewSessionId);
            }

            return success;
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error sending assessment to HR for interview session {SessionId}", interviewSessionId);
            return false;
        }
    }

    public async Task<List<FeedbackResponseDto>> GetInterviewerFeedbackHistoryAsync(Guid interviewerId, int page = 1, int pageSize = 10)
    {
        try
        {
            var feedbacks = await _context.Feedbacks
                .Include(f => f.InterviewSession)
                .ThenInclude(s => s.Interview)
                .ThenInclude(i => i.Interviewer)
                .Where(f => f.InterviewerId == interviewerId)
                .OrderByDescending(f => f.CreatedAt)
                .Skip((page - 1) * pageSize)
                .Take(pageSize)
                .ToListAsync();

            return feedbacks.Select(f => new FeedbackResponseDto
            {
                Id = f.Id,
                InterviewSessionId = f.InterviewSessionId,
                InterviewerId = f.InterviewerId,
                InterviewerName = $"{f.InterviewSession.Interview.Interviewer.FirstName} {f.InterviewSession.Interview.Interviewer.LastName}",
                TechnicalRating = f.TechnicalRating,
                CommunicationRating = f.CommunicationRating,
                OverallRating = f.OverallRating,
                InterviewerFeedback = f.InterviewerFeedback,
                AIAssessment = !string.IsNullOrEmpty(f.AIAssessment) 
                    ? System.Text.Json.JsonSerializer.Deserialize<AIAssessment>(f.AIAssessment)
                    : null,
                CreatedAt = f.CreatedAt,
                InterviewSummary = new InterviewSummaryDto
                {
                    InterviewId = f.InterviewSession.Interview.Id,
                    CandidateName = f.InterviewSession.Interview.CandidateName,
                    CandidateEmail = f.InterviewSession.Interview.CandidateEmail,
                    Technologies = f.InterviewSession.Interview.RequiredTechnologies,
                    ExperienceLevel = f.InterviewSession.Interview.ExperienceLevel.ToString(),
                    InterviewDate = f.InterviewSession.Interview.ScheduledAt,
                    Duration = f.InterviewSession.EndedAt.HasValue ? f.InterviewSession.EndedAt.Value - f.InterviewSession.StartedAt : TimeSpan.Zero
                }
            }).ToList();
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error retrieving feedback history for interviewer {InterviewerId}", interviewerId);
            throw;
        }
    }

    public async Task<List<FeedbackResponseDto>> GetHRFeedbackHistoryAsync(Guid hrId, int page = 1, int pageSize = 10)
    {
        try
        {
            var feedbacks = await _context.Feedbacks
                .Include(f => f.InterviewSession)
                .ThenInclude(s => s.Interview)
                .ThenInclude(i => i.HR)
                .Include(f => f.InterviewSession)
                .ThenInclude(s => s.Interview)
                .ThenInclude(i => i.Interviewer)
                .Where(f => f.InterviewSession.Interview.HRId == hrId)
                .OrderByDescending(f => f.CreatedAt)
                .Skip((page - 1) * pageSize)
                .Take(pageSize)
                .ToListAsync();

            return feedbacks.Select(f => new FeedbackResponseDto
            {
                Id = f.Id,
                InterviewSessionId = f.InterviewSessionId,
                InterviewerId = f.InterviewerId,
                InterviewerName = $"{f.InterviewSession.Interview.Interviewer.FirstName} {f.InterviewSession.Interview.Interviewer.LastName}",
                TechnicalRating = f.TechnicalRating,
                CommunicationRating = f.CommunicationRating,
                OverallRating = f.OverallRating,
                InterviewerFeedback = f.InterviewerFeedback,
                AIAssessment = !string.IsNullOrEmpty(f.AIAssessment) 
                    ? System.Text.Json.JsonSerializer.Deserialize<AIAssessment>(f.AIAssessment)
                    : null,
                CreatedAt = f.CreatedAt,
                InterviewSummary = new InterviewSummaryDto
                {
                    InterviewId = f.InterviewSession.Interview.Id,
                    CandidateName = f.InterviewSession.Interview.CandidateName,
                    CandidateEmail = f.InterviewSession.Interview.CandidateEmail,
                    Technologies = f.InterviewSession.Interview.RequiredTechnologies,
                    ExperienceLevel = f.InterviewSession.Interview.ExperienceLevel.ToString(),
                    InterviewDate = f.InterviewSession.Interview.ScheduledAt,
                    Duration = f.InterviewSession.EndedAt.HasValue ? f.InterviewSession.EndedAt.Value - f.InterviewSession.StartedAt : TimeSpan.Zero,
                    HRName = $"{f.InterviewSession.Interview.HR.FirstName} {f.InterviewSession.Interview.HR.LastName}",
                    HREmail = f.InterviewSession.Interview.HR.Email!
                }
            }).ToList();
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error retrieving feedback history for HR {HRId}", hrId);
            throw;
        }
    }

    private int CalculateCompositeScore(FeedbackResponseDto interviewerFeedback, AIAssessment aiAssessment)
    {
        // Weight interviewer feedback more heavily (70%) than AI assessment (30%)
        var interviewerAverage = (interviewerFeedback.TechnicalRating + interviewerFeedback.CommunicationRating + interviewerFeedback.OverallRating) / 3.0;
        var aiAverage = (aiAssessment.TechnicalScore + aiAssessment.CommunicationScore + aiAssessment.ProblemSolvingScore) / 3.0;
        
        var compositeScore = (interviewerAverage * 0.7) + (aiAverage * 0.3);
        
        return (int)Math.Round(compositeScore);
    }

    private string GenerateFinalRecommendation(int compositeScore, FeedbackResponseDto interviewerFeedback, AIAssessment aiAssessment)
    {
        return compositeScore switch
        {
            >= 8 => "Strong Hire - Excellent candidate with strong technical and communication skills",
            >= 6 => "Hire - Good candidate who meets requirements with some areas for growth",
            >= 4 => "Weak Hire - Candidate shows potential but has significant gaps to address",
            _ => "No Hire - Candidate does not meet the minimum requirements for this position"
        };
    }

    private (List<string> highlights, List<string> concerns) ExtractHighlightsAndConcerns(FeedbackResponseDto interviewerFeedback, AIAssessment aiAssessment)
    {
        var highlights = new List<string>();
        var concerns = new List<string>();

        // Analyze ratings for highlights and concerns
        if (interviewerFeedback.TechnicalRating >= 8)
            highlights.Add("Strong technical skills demonstrated");
        else if (interviewerFeedback.TechnicalRating <= 4)
            concerns.Add("Technical skills need improvement");

        if (interviewerFeedback.CommunicationRating >= 8)
            highlights.Add("Excellent communication and articulation");
        else if (interviewerFeedback.CommunicationRating <= 4)
            concerns.Add("Communication skills need development");

        if (aiAssessment.ProblemSolvingScore >= 8)
            highlights.Add("Strong problem-solving approach");
        else if (aiAssessment.ProblemSolvingScore <= 4)
            concerns.Add("Problem-solving methodology needs work");

        // Add AI-identified strengths and areas for improvement
        if (!string.IsNullOrEmpty(aiAssessment.StrengthsIdentified))
            highlights.Add(aiAssessment.StrengthsIdentified);

        if (!string.IsNullOrEmpty(aiAssessment.AreasForImprovement))
            concerns.Add(aiAssessment.AreasForImprovement);

        return (highlights, concerns);
    }
}