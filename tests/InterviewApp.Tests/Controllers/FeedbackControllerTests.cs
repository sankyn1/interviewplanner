using InterviewApp.API.Controllers;
using InterviewApp.Core.DTOs;
using InterviewApp.Core.Interfaces;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.Logging;
using Moq;
using System.Security.Claims;
using Xunit;

namespace InterviewApp.Tests.Controllers;

public class FeedbackControllerTests
{
    private readonly Mock<IFeedbackService> _mockFeedbackService;
    private readonly Mock<ILogger<FeedbackController>> _mockLogger;
    private readonly FeedbackController _controller;
    private readonly Guid _testUserId = Guid.NewGuid();
    private readonly Guid _testSessionId = Guid.NewGuid();

    public FeedbackControllerTests()
    {
        _mockFeedbackService = new Mock<IFeedbackService>();
        _mockLogger = new Mock<ILogger<FeedbackController>>();
        _controller = new FeedbackController(_mockFeedbackService.Object, _mockLogger.Object);

        // Setup user context
        var claims = new List<Claim>
        {
            new(ClaimTypes.NameIdentifier, _testUserId.ToString()),
            new(ClaimTypes.Role, "Interviewer")
        };
        var identity = new ClaimsIdentity(claims, "Test");
        var principal = new ClaimsPrincipal(identity);
        
        _controller.ControllerContext = new ControllerContext
        {
            HttpContext = new DefaultHttpContext { User = principal }
        };
    }

    [Fact]
    public async Task SubmitFeedback_ValidRequest_ReturnsOkResult()
    {
        // Arrange
        var feedbackDto = new FeedbackSubmissionDto
        {
            TechnicalRating = 8,
            CommunicationRating = 7,
            OverallRating = 8,
            InterviewerFeedback = "Great candidate with strong technical skills",
            RecommendForHiring = true
        };

        var expectedResponse = new FeedbackResponseDto
        {
            Id = Guid.NewGuid(),
            InterviewSessionId = _testSessionId,
            InterviewerId = _testUserId,
            InterviewerName = "John Doe",
            TechnicalRating = 8,
            CommunicationRating = 7,
            OverallRating = 8,
            InterviewerFeedback = "Great candidate with strong technical skills",
            CreatedAt = DateTime.UtcNow
        };

        _mockFeedbackService
            .Setup(s => s.SubmitFeedbackAsync(_testSessionId, _testUserId, feedbackDto))
            .ReturnsAsync(expectedResponse);

        // Act
        var result = await _controller.SubmitFeedback(_testSessionId, feedbackDto);

        // Assert
        var okResult = Assert.IsType<OkObjectResult>(result.Result);
        var response = Assert.IsType<FeedbackResponseDto>(okResult.Value);
        Assert.Equal(expectedResponse.Id, response.Id);
        Assert.Equal(expectedResponse.TechnicalRating, response.TechnicalRating);
    }

    [Fact]
    public async Task SubmitFeedback_InvalidOperation_ReturnsBadRequest()
    {
        // Arrange
        var feedbackDto = new FeedbackSubmissionDto
        {
            TechnicalRating = 8,
            CommunicationRating = 7,
            OverallRating = 8,
            InterviewerFeedback = "Test feedback"
        };

        _mockFeedbackService
            .Setup(s => s.SubmitFeedbackAsync(_testSessionId, _testUserId, feedbackDto))
            .ThrowsAsync(new InvalidOperationException("Feedback already submitted"));

        // Act
        var result = await _controller.SubmitFeedback(_testSessionId, feedbackDto);

        // Assert
        var badRequestResult = Assert.IsType<BadRequestObjectResult>(result.Result);
        var error = badRequestResult.Value;
        Assert.NotNull(error);
    }

    [Fact]
    public async Task SubmitFeedback_UnauthorizedAccess_ReturnsForbid()
    {
        // Arrange
        var feedbackDto = new FeedbackSubmissionDto
        {
            TechnicalRating = 8,
            CommunicationRating = 7,
            OverallRating = 8,
            InterviewerFeedback = "Test feedback"
        };

        _mockFeedbackService
            .Setup(s => s.SubmitFeedbackAsync(_testSessionId, _testUserId, feedbackDto))
            .ThrowsAsync(new UnauthorizedAccessException("Access denied"));

        // Act
        var result = await _controller.SubmitFeedback(_testSessionId, feedbackDto);

        // Assert
        Assert.IsType<ForbidResult>(result.Result);
    }

    [Fact]
    public async Task GetFeedback_ExistingFeedback_ReturnsOkResult()
    {
        // Arrange
        var expectedFeedback = new FeedbackResponseDto
        {
            Id = Guid.NewGuid(),
            InterviewSessionId = _testSessionId,
            InterviewerId = _testUserId,
            InterviewerName = "John Doe",
            TechnicalRating = 8,
            CommunicationRating = 7,
            OverallRating = 8,
            InterviewerFeedback = "Great candidate",
            CreatedAt = DateTime.UtcNow
        };

        _mockFeedbackService
            .Setup(s => s.GetFeedbackAsync(_testSessionId))
            .ReturnsAsync(expectedFeedback);

        // Act
        var result = await _controller.GetFeedback(_testSessionId);

        // Assert
        var okResult = Assert.IsType<OkObjectResult>(result.Result);
        var feedback = Assert.IsType<FeedbackResponseDto>(okResult.Value);
        Assert.Equal(expectedFeedback.Id, feedback.Id);
    }

    [Fact]
    public async Task GetFeedback_NonExistentFeedback_ReturnsNotFound()
    {
        // Arrange
        _mockFeedbackService
            .Setup(s => s.GetFeedbackAsync(_testSessionId))
            .ReturnsAsync((FeedbackResponseDto?)null);

        // Act
        var result = await _controller.GetFeedback(_testSessionId);

        // Assert
        Assert.IsType<NotFoundObjectResult>(result.Result);
    }

    [Fact]
    public async Task GetComprehensiveAssessment_ValidRequest_ReturnsOkResult()
    {
        // Arrange
        var expectedAssessment = new ComprehensiveAssessmentDto
        {
            InterviewSummary = new InterviewSummaryDto
            {
                CandidateName = "Jane Smith",
                InterviewDate = DateTime.UtcNow,
                Technologies = new List<string> { "C#", "React" }
            },
            CompositeScore = 8,
            FinalRecommendation = "Strong Hire"
        };

        _mockFeedbackService
            .Setup(s => s.GenerateComprehensiveAssessmentAsync(_testSessionId))
            .ReturnsAsync(expectedAssessment);

        // Act
        var result = await _controller.GetComprehensiveAssessment(_testSessionId);

        // Assert
        var okResult = Assert.IsType<OkObjectResult>(result.Result);
        var assessment = Assert.IsType<ComprehensiveAssessmentDto>(okResult.Value);
        Assert.Equal(expectedAssessment.CompositeScore, assessment.CompositeScore);
    }

    [Fact]
    public async Task ResendAssessmentToHR_Success_ReturnsOkResult()
    {
        // Arrange
        _mockFeedbackService
            .Setup(s => s.SendAssessmentToHRAsync(_testSessionId))
            .ReturnsAsync(true);

        // Act
        var result = await _controller.ResendAssessmentToHR(_testSessionId);

        // Assert
        var okResult = Assert.IsType<OkObjectResult>(result);
        Assert.NotNull(okResult.Value);
    }

    [Fact]
    public async Task ResendAssessmentToHR_Failure_ReturnsInternalServerError()
    {
        // Arrange
        _mockFeedbackService
            .Setup(s => s.SendAssessmentToHRAsync(_testSessionId))
            .ReturnsAsync(false);

        // Act
        var result = await _controller.ResendAssessmentToHR(_testSessionId);

        // Assert
        var statusResult = Assert.IsType<ObjectResult>(result);
        Assert.Equal(500, statusResult.StatusCode);
    }

    [Fact]
    public async Task GetInterviewerFeedbackHistory_ValidRequest_ReturnsOkResult()
    {
        // Arrange
        var expectedFeedbacks = new List<FeedbackResponseDto>
        {
            new()
            {
                Id = Guid.NewGuid(),
                InterviewSessionId = Guid.NewGuid(),
                InterviewerId = _testUserId,
                InterviewerName = "John Doe",
                TechnicalRating = 8,
                CommunicationRating = 7,
                OverallRating = 8,
                CreatedAt = DateTime.UtcNow
            }
        };

        _mockFeedbackService
            .Setup(s => s.GetInterviewerFeedbackHistoryAsync(_testUserId, 1, 10))
            .ReturnsAsync(expectedFeedbacks);

        // Act
        var result = await _controller.GetInterviewerFeedbackHistory();

        // Assert
        var okResult = Assert.IsType<OkObjectResult>(result.Result);
        var feedbacks = Assert.IsType<List<FeedbackResponseDto>>(okResult.Value);
        Assert.Single(feedbacks);
    }

    [Fact]
    public async Task GenerateAIAssessment_ValidRequest_ReturnsOkResult()
    {
        // Arrange
        var expectedAssessment = new AIAssessment
        {
            TechnicalScore = 8,
            CommunicationScore = 7,
            ProblemSolvingScore = 8,
            TechnicalFeedback = "Strong technical skills",
            RecommendForHiring = true,
            GeneratedAt = DateTime.UtcNow
        };

        _mockFeedbackService
            .Setup(s => s.GenerateAIAssessmentAsync(_testSessionId))
            .ReturnsAsync(expectedAssessment);

        // Act
        var result = await _controller.GenerateAIAssessment(_testSessionId);

        // Assert
        var okResult = Assert.IsType<OkObjectResult>(result.Result);
        var assessment = Assert.IsType<AIAssessment>(okResult.Value);
        Assert.Equal(expectedAssessment.TechnicalScore, assessment.TechnicalScore);
    }
}