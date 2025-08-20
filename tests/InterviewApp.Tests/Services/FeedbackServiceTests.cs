using InterviewApp.Core.DTOs;
using InterviewApp.Core.Entities;
using InterviewApp.Core.Interfaces;
using InterviewApp.Infrastructure.Data;
using InterviewApp.Infrastructure.Services;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;
using Moq;
using Xunit;

namespace InterviewApp.Tests.Services;

public class FeedbackServiceTests : IDisposable
{
    private readonly ApplicationDbContext _context;
    private readonly Mock<IAIService> _mockAIService;
    private readonly Mock<IEmailService> _mockEmailService;
    private readonly Mock<ILogger<FeedbackService>> _mockLogger;
    private readonly FeedbackService _feedbackService;

    public FeedbackServiceTests()
    {
        var options = new DbContextOptionsBuilder<ApplicationDbContext>()
            .UseInMemoryDatabase(databaseName: Guid.NewGuid().ToString())
            .Options;

        _context = new ApplicationDbContext(options);
        _mockAIService = new Mock<IAIService>();
        _mockEmailService = new Mock<IEmailService>();
        _mockLogger = new Mock<ILogger<FeedbackService>>();

        _feedbackService = new FeedbackService(
            _context,
            _mockAIService.Object,
            _mockEmailService.Object,
            _mockLogger.Object);

        SeedTestData();
    }

    [Fact]
    public async Task SubmitFeedbackAsync_ValidRequest_CreatesFeedbackSuccessfully()
    {
        // Arrange
        var interviewSessionId = Guid.Parse("11111111-1111-1111-1111-111111111111");
        var interviewerId = Guid.Parse("22222222-2222-2222-2222-222222222222");
        
        var feedbackDto = new FeedbackSubmissionDto
        {
            TechnicalRating = 8,
            CommunicationRating = 7,
            OverallRating = 8,
            InterviewerFeedback = "Excellent candidate with strong technical skills",
            RecommendForHiring = true
        };

        var aiAssessment = new AIAssessment
        {
            TechnicalScore = 8,
            CommunicationScore = 7,
            ProblemSolvingScore = 8,
            TechnicalFeedback = "Strong problem-solving approach",
            RecommendForHiring = true,
            GeneratedAt = DateTime.UtcNow
        };

        _mockAIService
            .Setup(s => s.AssessCandidateAsync(It.IsAny<string>(), It.IsAny<AssessmentContext>(), It.IsAny<Guid>()))
            .ReturnsAsync(new AIProviderResponse<AIAssessment> { Success = true, Data = aiAssessment });

        _mockEmailService
            .Setup(s => s.SendAssessmentReportAsync(It.IsAny<string>(), It.IsAny<ComprehensiveAssessmentDto>()))
            .ReturnsAsync(true);

        _mockEmailService
            .Setup(s => s.SendFeedbackConfirmationAsync(It.IsAny<string>(), It.IsAny<string>(), It.IsAny<DateTime>()))
            .ReturnsAsync(true);

        // Act
        var result = await _feedbackService.SubmitFeedbackAsync(interviewSessionId, interviewerId, feedbackDto);

        // Assert
        Assert.NotNull(result);
        Assert.Equal(interviewSessionId, result.InterviewSessionId);
        Assert.Equal(interviewerId, result.InterviewerId);
        Assert.Equal(feedbackDto.TechnicalRating, result.TechnicalRating);
        Assert.Equal(feedbackDto.CommunicationRating, result.CommunicationRating);
        Assert.Equal(feedbackDto.OverallRating, result.OverallRating);

        // Verify feedback was saved to database
        var savedFeedback = await _context.Feedbacks.FirstOrDefaultAsync(f => f.InterviewSessionId == interviewSessionId);
        Assert.NotNull(savedFeedback);
        Assert.Equal(feedbackDto.InterviewerFeedback, savedFeedback.InterviewerFeedback);
    }

    [Fact]
    public async Task SubmitFeedbackAsync_FeedbackAlreadyExists_ThrowsInvalidOperationException()
    {
        // Arrange
        var interviewSessionId = Guid.Parse("11111111-1111-1111-1111-111111111111");
        var interviewerId = Guid.Parse("22222222-2222-2222-2222-222222222222");

        // Add existing feedback
        var existingFeedback = new Feedback
        {
            Id = Guid.NewGuid(),
            InterviewSessionId = interviewSessionId,
            InterviewerId = interviewerId,
            TechnicalRating = 5,
            CommunicationRating = 5,
            OverallRating = 5,
            InterviewerFeedback = "Previous feedback",
            CreatedAt = DateTime.UtcNow
        };
        _context.Feedbacks.Add(existingFeedback);
        await _context.SaveChangesAsync();

        var feedbackDto = new FeedbackSubmissionDto
        {
            TechnicalRating = 8,
            CommunicationRating = 7,
            OverallRating = 8,
            InterviewerFeedback = "New feedback"
        };

        // Act & Assert
        await Assert.ThrowsAsync<InvalidOperationException>(
            () => _feedbackService.SubmitFeedbackAsync(interviewSessionId, interviewerId, feedbackDto));
    }

    [Fact]
    public async Task SubmitFeedbackAsync_UnauthorizedInterviewer_ThrowsUnauthorizedAccessException()
    {
        // Arrange
        var interviewSessionId = Guid.Parse("11111111-1111-1111-1111-111111111111");
        var unauthorizedInterviewerId = Guid.NewGuid(); // Different from the one in test data

        var feedbackDto = new FeedbackSubmissionDto
        {
            TechnicalRating = 8,
            CommunicationRating = 7,
            OverallRating = 8,
            InterviewerFeedback = "Unauthorized feedback"
        };

        // Act & Assert
        await Assert.ThrowsAsync<UnauthorizedAccessException>(
            () => _feedbackService.SubmitFeedbackAsync(interviewSessionId, unauthorizedInterviewerId, feedbackDto));
    }

    [Fact]
    public async Task GenerateAIAssessmentAsync_ValidSession_ReturnsAssessment()
    {
        // Arrange
        var interviewSessionId = Guid.Parse("11111111-1111-1111-1111-111111111111");
        
        var expectedAssessment = new AIAssessment
        {
            TechnicalScore = 8,
            CommunicationScore = 7,
            ProblemSolvingScore = 8,
            TechnicalFeedback = "Strong technical skills demonstrated",
            CommunicationFeedback = "Clear communication throughout",
            StrengthsIdentified = "Problem-solving, technical depth",
            AreasForImprovement = "Could improve on system design",
            RecommendForHiring = true,
            GeneratedAt = DateTime.UtcNow
        };

        _mockAIService
            .Setup(s => s.AssessCandidateAsync(It.IsAny<string>(), It.IsAny<AssessmentContext>(), It.IsAny<Guid>()))
            .ReturnsAsync(new AIProviderResponse<AIAssessment> { Success = true, Data = expectedAssessment });

        // Act
        var result = await _feedbackService.GenerateAIAssessmentAsync(interviewSessionId);

        // Assert
        Assert.NotNull(result);
        Assert.Equal(expectedAssessment.TechnicalScore, result.TechnicalScore);
        Assert.Equal(expectedAssessment.CommunicationScore, result.CommunicationScore);
        Assert.Equal(expectedAssessment.ProblemSolvingScore, result.ProblemSolvingScore);
    }

    [Fact]
    public async Task GenerateAIAssessmentAsync_NoTranscription_ThrowsInvalidOperationException()
    {
        // Arrange
        var sessionWithoutTranscription = new InterviewSession
        {
            Id = Guid.NewGuid(),
            InterviewId = Guid.Parse("33333333-3333-3333-3333-333333333333"),
            StartedAt = DateTime.UtcNow.AddHours(-1),
            EndedAt = DateTime.UtcNow,
            Transcription = null, // No transcription
            Status = SessionStatus.Completed
        };

        _context.InterviewSessions.Add(sessionWithoutTranscription);
        await _context.SaveChangesAsync();

        // Act & Assert
        await Assert.ThrowsAsync<InvalidOperationException>(
            () => _feedbackService.GenerateAIAssessmentAsync(sessionWithoutTranscription.Id));
    }

    [Fact]
    public async Task GetFeedbackAsync_ExistingFeedback_ReturnsFeedback()
    {
        // Arrange
        var interviewSessionId = Guid.Parse("11111111-1111-1111-1111-111111111111");
        var interviewerId = Guid.Parse("22222222-2222-2222-2222-222222222222");

        var feedback = new Feedback
        {
            Id = Guid.NewGuid(),
            InterviewSessionId = interviewSessionId,
            InterviewerId = interviewerId,
            TechnicalRating = 8,
            CommunicationRating = 7,
            OverallRating = 8,
            InterviewerFeedback = "Great candidate",
            CreatedAt = DateTime.UtcNow
        };

        _context.Feedbacks.Add(feedback);
        await _context.SaveChangesAsync();

        // Act
        var result = await _feedbackService.GetFeedbackAsync(interviewSessionId);

        // Assert
        Assert.NotNull(result);
        Assert.Equal(feedback.Id, result.Id);
        Assert.Equal(feedback.TechnicalRating, result.TechnicalRating);
        Assert.Equal(feedback.InterviewerFeedback, result.InterviewerFeedback);
    }

    [Fact]
    public async Task GetFeedbackAsync_NonExistentFeedback_ReturnsNull()
    {
        // Arrange
        var nonExistentSessionId = Guid.NewGuid();

        // Act
        var result = await _feedbackService.GetFeedbackAsync(nonExistentSessionId);

        // Assert
        Assert.Null(result);
    }

    [Fact]
    public async Task SendAssessmentToHRAsync_ValidSession_SendsEmailSuccessfully()
    {
        // Arrange
        var interviewSessionId = Guid.Parse("11111111-1111-1111-1111-111111111111");
        var interviewerId = Guid.Parse("22222222-2222-2222-2222-222222222222");

        var feedback = new Feedback
        {
            Id = Guid.NewGuid(),
            InterviewSessionId = interviewSessionId,
            InterviewerId = interviewerId,
            TechnicalRating = 8,
            CommunicationRating = 7,
            OverallRating = 8,
            InterviewerFeedback = "Great candidate",
            AIAssessment = System.Text.Json.JsonSerializer.Serialize(new AIAssessment
            {
                TechnicalScore = 8,
                CommunicationScore = 7,
                ProblemSolvingScore = 8
            }),
            CreatedAt = DateTime.UtcNow
        };

        _context.Feedbacks.Add(feedback);
        await _context.SaveChangesAsync();

        _mockEmailService
            .Setup(s => s.SendAssessmentReportAsync(It.IsAny<string>(), It.IsAny<ComprehensiveAssessmentDto>()))
            .ReturnsAsync(true);

        // Act
        var result = await _feedbackService.SendAssessmentToHRAsync(interviewSessionId);

        // Assert
        Assert.True(result);
        _mockEmailService.Verify(
            s => s.SendAssessmentReportAsync(It.IsAny<string>(), It.IsAny<ComprehensiveAssessmentDto>()),
            Times.Once);
    }

    private void SeedTestData()
    {
        var hrUser = new User
        {
            Id = Guid.Parse("44444444-4444-4444-4444-444444444444"),
            Email = "hr@test.com",
            FirstName = "HR",
            LastName = "Manager",
            Role = UserRole.HR
        };

        var interviewerUser = new User
        {
            Id = Guid.Parse("22222222-2222-2222-2222-222222222222"),
            Email = "interviewer@test.com",
            FirstName = "John",
            LastName = "Interviewer",
            Role = UserRole.Interviewer
        };

        var interview = new Interview
        {
            Id = Guid.Parse("33333333-3333-3333-3333-333333333333"),
            HRId = hrUser.Id,
            InterviewerId = interviewerUser.Id,
            CandidateName = "Jane Candidate",
            CandidateEmail = "jane@test.com",
            RequiredTechnologies = new List<string> { "C#", "React" },
            ExperienceLevel = ExperienceLevel.Mid,
            ScheduledAt = DateTime.UtcNow,
            Status = InterviewStatus.Completed
        };

        var interviewSession = new InterviewSession
        {
            Id = Guid.Parse("11111111-1111-1111-1111-111111111111"),
            InterviewId = interview.Id,
            StartedAt = DateTime.UtcNow.AddHours(-2),
            EndedAt = DateTime.UtcNow.AddHours(-1),
            Transcription = "This is a sample transcription of the interview...",
            Status = SessionStatus.Completed
        };

        _context.Users.AddRange(hrUser, interviewerUser);
        _context.Interviews.Add(interview);
        _context.InterviewSessions.Add(interviewSession);
        _context.SaveChanges();
    }

    public void Dispose()
    {
        _context.Dispose();
    }
}