using InterviewApp.Core.DTOs;
using InterviewApp.Core.Entities;
using InterviewApp.Infrastructure.Data;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using System.Net.Http.Headers;
using System.Text;
using System.Text.Json;
using Xunit;

namespace InterviewApp.Tests.Integration;

public class FeedbackWorkflowIntegrationTests : IClassFixture<WebApplicationFactory<Program>>
{
    private readonly WebApplicationFactory<Program> _factory;
    private readonly HttpClient _client;

    public FeedbackWorkflowIntegrationTests(WebApplicationFactory<Program> factory)
    {
        _factory = factory.WithWebHostBuilder(builder =>
        {
            builder.UseEnvironment("Testing");
            builder.ConfigureServices(services =>
            {
                // Remove the existing DbContext registration
                var descriptor = services.SingleOrDefault(d => d.ServiceType == typeof(DbContextOptions<ApplicationDbContext>));
                if (descriptor != null)
                {
                    services.Remove(descriptor);
                }

                // Add in-memory database for testing
                services.AddDbContext<ApplicationDbContext>(options =>
                {
                    options.UseInMemoryDatabase("TestDb_" + Guid.NewGuid());
                });
            });
        });

        _client = _factory.CreateClient();
    }

    [Fact]
    public async Task CompleteWorkflow_SubmitFeedback_GenerateAssessment_SendEmail_Success()
    {
        // Arrange
        using var scope = _factory.Services.CreateScope();
        var context = scope.ServiceProvider.GetRequiredService<ApplicationDbContext>();
        
        var testData = await SeedTestDataAsync(context);
        var token = await GetAuthTokenAsync(testData.InterviewerId);
        
        _client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", token);

        var feedbackDto = new FeedbackSubmissionDto
        {
            TechnicalRating = 8,
            CommunicationRating = 7,
            OverallRating = 8,
            InterviewerFeedback = "Excellent candidate with strong technical skills and good communication. Demonstrated solid problem-solving abilities throughout the interview.",
            StrengthsNoted = new List<string> { "Strong technical knowledge", "Good problem-solving approach" },
            AreasForImprovement = new List<string> { "Could improve on system design patterns" },
            RecommendForHiring = true
        };

        // Act 1: Submit feedback
        var feedbackJson = JsonSerializer.Serialize(feedbackDto);
        var feedbackContent = new StringContent(feedbackJson, Encoding.UTF8, "application/json");
        
        var submitResponse = await _client.PostAsync($"/api/feedback/submit/{testData.SessionId}", feedbackContent);

        // Assert 1: Feedback submission
        Assert.True(submitResponse.IsSuccessStatusCode, $"Feedback submission failed: {await submitResponse.Content.ReadAsStringAsync()}");
        
        var feedbackResponseJson = await submitResponse.Content.ReadAsStringAsync();
        var feedbackResponse = JsonSerializer.Deserialize<FeedbackResponseDto>(feedbackResponseJson, new JsonSerializerOptions { PropertyNameCaseInsensitive = true });
        
        Assert.NotNull(feedbackResponse);
        Assert.Equal(testData.SessionId, feedbackResponse.InterviewSessionId);
        Assert.Equal(feedbackDto.TechnicalRating, feedbackResponse.TechnicalRating);

        // Act 2: Get comprehensive assessment
        var assessmentResponse = await _client.GetAsync($"/api/feedback/assessment/{testData.SessionId}");

        // Assert 2: Assessment generation
        Assert.True(assessmentResponse.IsSuccessStatusCode, $"Assessment retrieval failed: {await assessmentResponse.Content.ReadAsStringAsync()}");
        
        var assessmentJson = await assessmentResponse.Content.ReadAsStringAsync();
        var assessment = JsonSerializer.Deserialize<ComprehensiveAssessmentDto>(assessmentJson, new JsonSerializerOptions { PropertyNameCaseInsensitive = true });
        
        Assert.NotNull(assessment);
        Assert.Equal("Jane Candidate", assessment.InterviewSummary.CandidateName);
        Assert.True(assessment.CompositeScore > 0);
        Assert.NotEmpty(assessment.FinalRecommendation);

        // Act 3: Resend assessment to HR
        var resendResponse = await _client.PostAsync($"/api/feedback/resend-assessment/{testData.SessionId}", null);

        // Assert 3: Email sending (would be mocked in real scenario)
        Assert.True(resendResponse.IsSuccessStatusCode, $"Assessment resend failed: {await resendResponse.Content.ReadAsStringAsync()}");

        // Verify feedback was persisted in database
        var savedFeedback = await context.Feedbacks
            .FirstOrDefaultAsync(f => f.InterviewSessionId == testData.SessionId);
        
        Assert.NotNull(savedFeedback);
        Assert.Equal(feedbackDto.InterviewerFeedback, savedFeedback.InterviewerFeedback);
        Assert.NotNull(savedFeedback.AIAssessment);
    }

    [Fact]
    public async Task GetFeedbackHistory_Interviewer_ReturnsCorrectData()
    {
        // Arrange
        using var scope = _factory.Services.CreateScope();
        var context = scope.ServiceProvider.GetRequiredService<ApplicationDbContext>();
        
        var testData = await SeedTestDataAsync(context);
        await SeedFeedbackDataAsync(context, testData);
        
        var token = await GetAuthTokenAsync(testData.InterviewerId);
        _client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", token);

        // Act
        var response = await _client.GetAsync("/api/feedback/interviewer/history?page=1&pageSize=10");

        // Assert
        Assert.True(response.IsSuccessStatusCode);
        
        var responseJson = await response.Content.ReadAsStringAsync();
        var feedbacks = JsonSerializer.Deserialize<List<FeedbackResponseDto>>(responseJson, new JsonSerializerOptions { PropertyNameCaseInsensitive = true });
        
        Assert.NotNull(feedbacks);
        Assert.NotEmpty(feedbacks);
        Assert.All(feedbacks, f => Assert.Equal(testData.InterviewerId, f.InterviewerId));
    }

    [Fact]
    public async Task GetFeedbackHistory_HR_ReturnsCorrectData()
    {
        // Arrange
        using var scope = _factory.Services.CreateScope();
        var context = scope.ServiceProvider.GetRequiredService<ApplicationDbContext>();
        
        var testData = await SeedTestDataAsync(context);
        await SeedFeedbackDataAsync(context, testData);
        
        var token = await GetAuthTokenAsync(testData.HRId);
        _client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", token);

        // Act
        var response = await _client.GetAsync("/api/feedback/hr/history?page=1&pageSize=10");

        // Assert
        Assert.True(response.IsSuccessStatusCode);
        
        var responseJson = await response.Content.ReadAsStringAsync();
        var feedbacks = JsonSerializer.Deserialize<List<FeedbackResponseDto>>(responseJson, new JsonSerializerOptions { PropertyNameCaseInsensitive = true });
        
        Assert.NotNull(feedbacks);
        Assert.NotEmpty(feedbacks);
    }

    [Fact]
    public async Task SubmitFeedback_DuplicateSubmission_ReturnsBadRequest()
    {
        // Arrange
        using var scope = _factory.Services.CreateScope();
        var context = scope.ServiceProvider.GetRequiredService<ApplicationDbContext>();
        
        var testData = await SeedTestDataAsync(context);
        await SeedFeedbackDataAsync(context, testData); // Already has feedback
        
        var token = await GetAuthTokenAsync(testData.InterviewerId);
        _client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", token);

        var feedbackDto = new FeedbackSubmissionDto
        {
            TechnicalRating = 8,
            CommunicationRating = 7,
            OverallRating = 8,
            InterviewerFeedback = "Duplicate feedback attempt"
        };

        // Act
        var feedbackJson = JsonSerializer.Serialize(feedbackDto);
        var feedbackContent = new StringContent(feedbackJson, Encoding.UTF8, "application/json");
        
        var response = await _client.PostAsync($"/api/feedback/submit/{testData.SessionId}", feedbackContent);

        // Assert
        Assert.False(response.IsSuccessStatusCode);
        Assert.Equal(System.Net.HttpStatusCode.BadRequest, response.StatusCode);
    }

    [Fact]
    public async Task SubmitFeedback_UnauthorizedInterviewer_ReturnsForbidden()
    {
        // Arrange
        using var scope = _factory.Services.CreateScope();
        var context = scope.ServiceProvider.GetRequiredService<ApplicationDbContext>();
        
        var testData = await SeedTestDataAsync(context);
        
        // Create different interviewer
        var unauthorizedInterviewer = new User
        {
            Id = Guid.NewGuid(),
            Email = "unauthorized@test.com",
            FirstName = "Unauthorized",
            LastName = "Interviewer",
            Role = UserRole.Interviewer,
            IsActive = true,
            CreatedAt = DateTime.UtcNow
        };
        context.Users.Add(unauthorizedInterviewer);
        await context.SaveChangesAsync();
        
        var token = await GetAuthTokenAsync(unauthorizedInterviewer.Id);
        _client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", token);

        var feedbackDto = new FeedbackSubmissionDto
        {
            TechnicalRating = 8,
            CommunicationRating = 7,
            OverallRating = 8,
            InterviewerFeedback = "Unauthorized feedback"
        };

        // Act
        var feedbackJson = JsonSerializer.Serialize(feedbackDto);
        var feedbackContent = new StringContent(feedbackJson, Encoding.UTF8, "application/json");
        
        var response = await _client.PostAsync($"/api/feedback/submit/{testData.SessionId}", feedbackContent);

        // Assert
        Assert.False(response.IsSuccessStatusCode);
        Assert.Equal(System.Net.HttpStatusCode.Forbidden, response.StatusCode);
    }

    private async Task<TestData> SeedTestDataAsync(ApplicationDbContext context)
    {
        var hrUser = new User
        {
            Id = Guid.NewGuid(),
            Email = "hr@test.com",
            FirstName = "HR",
            LastName = "Manager",
            Role = UserRole.HR,
            IsActive = true,
            CreatedAt = DateTime.UtcNow
        };

        var interviewerUser = new User
        {
            Id = Guid.NewGuid(),
            Email = "interviewer@test.com",
            FirstName = "John",
            LastName = "Interviewer",
            Role = UserRole.Interviewer,
            IsActive = true,
            CreatedAt = DateTime.UtcNow
        };

        var interview = new Interview
        {
            Id = Guid.NewGuid(),
            HRId = hrUser.Id,
            InterviewerId = interviewerUser.Id,
            CandidateName = "Jane Candidate",
            CandidateEmail = "jane@test.com",
            RequiredTechnologies = new List<string> { "C#", "React", "SQL" },
            ExperienceLevel = ExperienceLevel.Mid,
            ScheduledAt = DateTime.UtcNow,
            Status = InterviewStatus.Completed,
            CreatedAt = DateTime.UtcNow
        };

        var interviewSession = new InterviewSession
        {
            Id = Guid.NewGuid(),
            InterviewId = interview.Id,
            StartedAt = DateTime.UtcNow.AddHours(-2),
            EndedAt = DateTime.UtcNow.AddHours(-1),
            Transcription = "This is a comprehensive interview transcription. The candidate demonstrated strong technical skills in C# and React. They showed good problem-solving abilities when working through the coding challenges. Communication was clear and professional throughout the session.",
            AIGeneratedQuestions = JsonSerializer.Serialize(new List<QuestionDetailsDto>
            {
                new() { QuestionText = "Explain SOLID principles", Technology = "C#", Difficulty = DifficultyLevel.Medium, Source = QuestionSource.AIGenerated },
                new() { QuestionText = "How do React hooks work?", Technology = "React", Difficulty = DifficultyLevel.Medium, Source = QuestionSource.AIGenerated }
            }),
            DatabaseQuestionsUsed = JsonSerializer.Serialize(new List<QuestionDetailsDto>
            {
                new() { QuestionText = "What is dependency injection?", Technology = "C#", Difficulty = DifficultyLevel.Easy, Source = QuestionSource.Database }
            }),
            Status = SessionStatus.Completed
        };

        context.Users.AddRange(hrUser, interviewerUser);
        context.Interviews.Add(interview);
        context.InterviewSessions.Add(interviewSession);
        await context.SaveChangesAsync();

        return new TestData
        {
            HRId = hrUser.Id,
            InterviewerId = interviewerUser.Id,
            InterviewId = interview.Id,
            SessionId = interviewSession.Id
        };
    }

    private async Task SeedFeedbackDataAsync(ApplicationDbContext context, TestData testData)
    {
        var feedback = new Feedback
        {
            Id = Guid.NewGuid(),
            InterviewSessionId = testData.SessionId,
            InterviewerId = testData.InterviewerId,
            TechnicalRating = 8,
            CommunicationRating = 7,
            OverallRating = 8,
            InterviewerFeedback = "Great candidate with strong skills",
            AIAssessment = JsonSerializer.Serialize(new AIAssessment
            {
                TechnicalScore = 8,
                CommunicationScore = 7,
                ProblemSolvingScore = 8,
                TechnicalFeedback = "Strong technical knowledge",
                CommunicationFeedback = "Clear communication",
                RecommendForHiring = true,
                GeneratedAt = DateTime.UtcNow
            }),
            CreatedAt = DateTime.UtcNow
        };

        context.Feedbacks.Add(feedback);
        await context.SaveChangesAsync();
    }

    private async Task<string> GetAuthTokenAsync(Guid userId)
    {
        // This would normally use the actual auth service
        // For testing, we'll create a simple JWT token
        // In a real scenario, you'd use the IJwtService
        return "test-jwt-token-" + userId;
    }

    private class TestData
    {
        public Guid HRId { get; set; }
        public Guid InterviewerId { get; set; }
        public Guid InterviewId { get; set; }
        public Guid SessionId { get; set; }
    }
}