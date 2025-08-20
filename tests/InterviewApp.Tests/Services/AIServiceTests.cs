using InterviewApp.Core.DTOs;
using InterviewApp.Core.Entities;
using InterviewApp.Core.Interfaces;
using InterviewApp.Infrastructure.Services;
using Microsoft.Extensions.Logging;
using Moq;
using Xunit;

namespace InterviewApp.Tests.Services;

public class AIServiceTests
{
    private readonly Mock<IAIConfigurationService> _mockConfigurationService;
    private readonly Mock<IAIProvider> _mockProvider;
    private readonly Mock<ILogger<AIService>> _mockLogger;
    private readonly AIService _aiService;
    private readonly Guid _testUserId = Guid.NewGuid();

    public AIServiceTests()
    {
        _mockConfigurationService = new Mock<IAIConfigurationService>();
        _mockProvider = new Mock<IAIProvider>();
        _mockLogger = new Mock<ILogger<AIService>>();

        _mockProvider.Setup(p => p.ProviderName).Returns("TestProvider");

        var providers = new List<IAIProvider> { _mockProvider.Object };
        _aiService = new AIService(_mockConfigurationService.Object, providers, _mockLogger.Object);
    }

    [Fact]
    public async Task GenerateQuestionsAsync_WithValidRequest_ReturnsSuccessResponse()
    {
        // Arrange
        var request = new QuestionGenerationRequest
        {
            Technologies = new List<string> { "C#", ".NET" },
            ExperienceLevel = ExperienceLevel.Mid,
            AIProvider = "TestProvider",
            MaxQuestions = 5
        };

        var expectedQuestions = new List<GeneratedQuestion>
        {
            new GeneratedQuestion
            {
                QuestionText = "What is dependency injection?",
                Technology = "C#",
                Difficulty = DifficultyLevel.Medium,
                Type = QuestionType.Technical
            }
        };

        var expectedResponse = new AIProviderResponse<List<GeneratedQuestion>>
        {
            Success = true,
            Data = expectedQuestions,
            TokensUsed = 100,
            EstimatedCost = 0.01m,
            Provider = "TestProvider"
        };

        _mockConfigurationService.Setup(s => s.CheckDailyLimitAsync(_testUserId, "TestProvider"))
            .ReturnsAsync(true);

        _mockConfigurationService.Setup(s => s.GetConfigurationAsync("TestProvider"))
            .ReturnsAsync(new AIConfigurationDto
            {
                ProviderName = "TestProvider",
                IsActive = true,
                ApiKey = "test-key"
            });

        _mockProvider.Setup(p => p.Initialize(It.IsAny<Dictionary<string, object>>()));
        _mockProvider.Setup(p => p.IsAvailable).Returns(true);
        _mockProvider.Setup(p => p.GenerateQuestionsAsync(request))
            .ReturnsAsync(expectedResponse);

        // Act
        var result = await _aiService.GenerateQuestionsAsync(request, _testUserId);

        // Assert
        Assert.True(result.Success);
        Assert.Equal(expectedQuestions.Count, result.Data?.Count);
        Assert.Equal("TestProvider", result.Provider);
        Assert.Equal(100, result.TokensUsed);

        _mockConfigurationService.Verify(s => s.LogUsageAsync(
            _testUserId, 
            "TestProvider", 
            "QuestionGeneration", 
            100, 
            0.01m), Times.Once);
    }

    [Fact]
    public async Task GenerateQuestionsAsync_WithExceededQuota_ReturnsErrorResponse()
    {
        // Arrange
        var request = new QuestionGenerationRequest
        {
            AIProvider = "TestProvider"
        };

        _mockConfigurationService.Setup(s => s.CheckDailyLimitAsync(_testUserId, "TestProvider"))
            .ReturnsAsync(false);

        // Act
        var result = await _aiService.GenerateQuestionsAsync(request, _testUserId);

        // Assert
        Assert.False(result.Success);
        Assert.Contains("Daily usage limit exceeded", result.ErrorMessage);
        Assert.Equal("TestProvider", result.Provider);
    }

    [Fact]
    public async Task GenerateQuestionsAsync_WithUnavailableProvider_ReturnsErrorResponse()
    {
        // Arrange
        var request = new QuestionGenerationRequest
        {
            AIProvider = "NonExistentProvider"
        };

        _mockConfigurationService.Setup(s => s.CheckDailyLimitAsync(_testUserId, "NonExistentProvider"))
            .ReturnsAsync(true);

        // Act
        var result = await _aiService.GenerateQuestionsAsync(request, _testUserId);

        // Assert
        Assert.False(result.Success);
        Assert.Contains("not available or not configured", result.ErrorMessage);
        Assert.Equal("NonExistentProvider", result.Provider);
    }

    [Fact]
    public async Task GenerateFollowUpQuestionsAsync_WithValidContext_ReturnsSuccessResponse()
    {
        // Arrange
        var context = new InterviewContext
        {
            InterviewId = Guid.NewGuid(),
            CandidateResponse = "I use dependency injection for loose coupling",
            CurrentQuestion = "What is dependency injection?",
            Technologies = new List<string> { "C#" },
            ExperienceLevel = ExperienceLevel.Mid
        };

        var expectedQuestions = new List<GeneratedQuestion>
        {
            new GeneratedQuestion
            {
                QuestionText = "Can you explain the different types of dependency injection?",
                Technology = "C#",
                Difficulty = DifficultyLevel.Medium,
                Type = QuestionType.Technical
            }
        };

        var expectedResponse = new AIProviderResponse<List<GeneratedQuestion>>
        {
            Success = true,
            Data = expectedQuestions,
            TokensUsed = 80,
            EstimatedCost = 0.008m,
            Provider = "TestProvider"
        };

        _mockConfigurationService.Setup(s => s.GetActiveConfigurationsAsync())
            .ReturnsAsync(new List<AIConfigurationDto>
            {
                new AIConfigurationDto
                {
                    ProviderName = "TestProvider",
                    IsActive = true,
                    ApiKey = "test-key"
                }
            });

        _mockConfigurationService.Setup(s => s.CheckDailyLimitAsync(_testUserId, "TestProvider"))
            .ReturnsAsync(true);

        _mockConfigurationService.Setup(s => s.GetConfigurationAsync("TestProvider"))
            .ReturnsAsync(new AIConfigurationDto
            {
                ProviderName = "TestProvider",
                IsActive = true,
                ApiKey = "test-key"
            });

        _mockProvider.Setup(p => p.Initialize(It.IsAny<Dictionary<string, object>>()));
        _mockProvider.Setup(p => p.IsAvailable).Returns(true);
        _mockProvider.Setup(p => p.GenerateFollowUpQuestionsAsync(context))
            .ReturnsAsync(expectedResponse);

        // Act
        var result = await _aiService.GenerateFollowUpQuestionsAsync(context, _testUserId);

        // Assert
        Assert.True(result.Success);
        Assert.Equal(expectedQuestions.Count, result.Data?.Count);
        Assert.Equal("TestProvider", result.Provider);

        _mockConfigurationService.Verify(s => s.LogUsageAsync(
            _testUserId, 
            "TestProvider", 
            "FollowUpGeneration", 
            80, 
            0.008m), Times.Once);
    }

    [Fact]
    public async Task AssessCandidateAsync_WithValidData_ReturnsSuccessResponse()
    {
        // Arrange
        var transcription = "Candidate discussed dependency injection and SOLID principles...";
        var context = new AssessmentContext
        {
            InterviewId = Guid.NewGuid(),
            Technologies = new List<string> { "C#", ".NET" },
            ExperienceLevel = ExperienceLevel.Mid,
            JobDescription = "Senior .NET Developer position"
        };

        var expectedAssessment = new AIAssessment
        {
            TechnicalScore = 8,
            CommunicationScore = 7,
            ProblemSolvingScore = 8,
            OverallScore = 8,
            TechnicalFeedback = "Strong understanding of .NET concepts",
            CommunicationFeedback = "Clear and articulate responses",
            OverallRecommendation = "Hire"
        };

        var expectedResponse = new AIProviderResponse<AIAssessment>
        {
            Success = true,
            Data = expectedAssessment,
            TokensUsed = 200,
            EstimatedCost = 0.02m,
            Provider = "TestProvider"
        };

        _mockConfigurationService.Setup(s => s.GetActiveConfigurationsAsync())
            .ReturnsAsync(new List<AIConfigurationDto>
            {
                new AIConfigurationDto
                {
                    ProviderName = "TestProvider",
                    IsActive = true,
                    ApiKey = "test-key"
                }
            });

        _mockConfigurationService.Setup(s => s.CheckDailyLimitAsync(_testUserId, "TestProvider"))
            .ReturnsAsync(true);

        _mockConfigurationService.Setup(s => s.GetConfigurationAsync("TestProvider"))
            .ReturnsAsync(new AIConfigurationDto
            {
                ProviderName = "TestProvider",
                IsActive = true,
                ApiKey = "test-key"
            });

        _mockProvider.Setup(p => p.Initialize(It.IsAny<Dictionary<string, object>>()));
        _mockProvider.Setup(p => p.IsAvailable).Returns(true);
        _mockProvider.Setup(p => p.AssessCandidateAsync(transcription, context))
            .ReturnsAsync(expectedResponse);

        // Act
        var result = await _aiService.AssessCandidateAsync(transcription, context, _testUserId);

        // Assert
        Assert.True(result.Success);
        Assert.NotNull(result.Data);
        Assert.Equal(8, result.Data.TechnicalScore);
        Assert.Equal("Hire", result.Data.OverallRecommendation);

        _mockConfigurationService.Verify(s => s.LogUsageAsync(
            _testUserId, 
            "TestProvider", 
            "CandidateAssessment", 
            200, 
            0.02m), Times.Once);
    }

    [Fact]
    public async Task ValidateApiKeyAsync_WithValidKey_ReturnsTrue()
    {
        // Arrange
        var provider = "TestProvider";
        var apiKey = "valid-api-key";

        _mockProvider.Setup(p => p.ValidateApiKeyAsync(apiKey))
            .ReturnsAsync(true);

        // Act
        var result = await _aiService.ValidateApiKeyAsync(provider, apiKey);

        // Assert
        Assert.True(result);
    }

    [Fact]
    public async Task ValidateApiKeyAsync_WithInvalidKey_ReturnsFalse()
    {
        // Arrange
        var provider = "TestProvider";
        var apiKey = "invalid-api-key";

        _mockProvider.Setup(p => p.ValidateApiKeyAsync(apiKey))
            .ReturnsAsync(false);

        // Act
        var result = await _aiService.ValidateApiKeyAsync(provider, apiKey);

        // Assert
        Assert.False(result);
    }

    [Fact]
    public async Task GetAvailableProvidersAsync_WithActiveConfigurations_ReturnsProviderList()
    {
        // Arrange
        var configurations = new List<AIConfigurationDto>
        {
            new AIConfigurationDto
            {
                ProviderName = "TestProvider",
                IsActive = true,
                ApiKey = "test-key"
            }
        };

        _mockConfigurationService.Setup(s => s.GetActiveConfigurationsAsync())
            .ReturnsAsync(configurations);

        _mockProvider.Setup(p => p.Initialize(It.IsAny<Dictionary<string, object>>()));
        _mockProvider.Setup(p => p.IsAvailable).Returns(true);

        // Act
        var result = await _aiService.GetAvailableProvidersAsync();

        // Assert
        Assert.Single(result);
        Assert.Contains("TestProvider", result);
    }

    [Fact]
    public async Task CheckUsageQuotaAsync_WithinLimit_ReturnsTrue()
    {
        // Arrange
        _mockConfigurationService.Setup(s => s.CheckDailyLimitAsync(_testUserId, "TestProvider"))
            .ReturnsAsync(true);

        // Act
        var result = await _aiService.CheckUsageQuotaAsync(_testUserId, "TestProvider");

        // Assert
        Assert.True(result);
    }

    [Fact]
    public async Task CheckUsageQuotaAsync_ExceededLimit_ReturnsFalse()
    {
        // Arrange
        _mockConfigurationService.Setup(s => s.CheckDailyLimitAsync(_testUserId, "TestProvider"))
            .ReturnsAsync(false);

        // Act
        var result = await _aiService.CheckUsageQuotaAsync(_testUserId, "TestProvider");

        // Assert
        Assert.False(result);
    }

    [Fact]
    public async Task GetUsageStatsAsync_WithValidParameters_ReturnsStats()
    {
        // Arrange
        var expectedStats = new AIUsageStats
        {
            Provider = "TestProvider",
            TotalRequests = 10,
            TotalTokens = 1000,
            TotalCost = 0.10m,
            PeriodStart = DateTime.UtcNow.AddDays(-7),
            PeriodEnd = DateTime.UtcNow
        };

        _mockConfigurationService.Setup(s => s.GetUsageStatsAsync(
            _testUserId, "TestProvider", It.IsAny<DateTime?>(), It.IsAny<DateTime?>()))
            .ReturnsAsync(expectedStats);

        // Act
        var result = await _aiService.GetUsageStatsAsync(_testUserId, "TestProvider");

        // Assert
        Assert.Equal(expectedStats.TotalRequests, result.TotalRequests);
        Assert.Equal(expectedStats.TotalTokens, result.TotalTokens);
        Assert.Equal(expectedStats.TotalCost, result.TotalCost);
    }
}