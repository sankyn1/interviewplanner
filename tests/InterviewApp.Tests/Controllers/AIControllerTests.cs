using InterviewApp.API.Controllers;
using InterviewApp.Core.DTOs;
using InterviewApp.Core.Entities;
using InterviewApp.Core.Interfaces;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.Logging;
using Moq;
using System.Security.Claims;
using Xunit;

namespace InterviewApp.Tests.Controllers;

public class AIControllerTests
{
    private readonly Mock<IAIService> _mockAIService;
    private readonly Mock<IAIConfigurationService> _mockConfigurationService;
    private readonly Mock<ILogger<AIController>> _mockLogger;
    private readonly AIController _controller;
    private readonly Guid _testUserId = Guid.NewGuid();

    public AIControllerTests()
    {
        _mockAIService = new Mock<IAIService>();
        _mockConfigurationService = new Mock<IAIConfigurationService>();
        _mockLogger = new Mock<ILogger<AIController>>();

        _controller = new AIController(_mockAIService.Object, _mockConfigurationService.Object, _mockLogger.Object);

        // Setup user context
        var claims = new List<Claim>
        {
            new Claim(ClaimTypes.NameIdentifier, _testUserId.ToString()),
            new Claim(ClaimTypes.Role, "HR")
        };
        var identity = new ClaimsIdentity(claims, "TestAuthType");
        var claimsPrincipal = new ClaimsPrincipal(identity);

        _controller.ControllerContext = new ControllerContext
        {
            HttpContext = new DefaultHttpContext
            {
                User = claimsPrincipal
            }
        };
    }

    [Fact]
    public async Task GenerateQuestions_WithValidRequest_ReturnsOkResult()
    {
        // Arrange
        var request = new QuestionGenerationRequest
        {
            Technologies = new List<string> { "C#", ".NET" },
            ExperienceLevel = ExperienceLevel.Mid,
            AIProvider = "OpenAI",
            MaxQuestions = 5
        };

        var expectedResponse = new AIProviderResponse<List<GeneratedQuestion>>
        {
            Success = true,
            Data = new List<GeneratedQuestion>
            {
                new GeneratedQuestion
                {
                    QuestionText = "What is dependency injection?",
                    Technology = "C#",
                    Difficulty = DifficultyLevel.Medium,
                    Type = QuestionType.Technical
                }
            },
            TokensUsed = 100,
            EstimatedCost = 0.01m,
            Provider = "OpenAI"
        };

        _mockAIService.Setup(s => s.GenerateQuestionsAsync(request, _testUserId))
            .ReturnsAsync(expectedResponse);

        // Act
        var result = await _controller.GenerateQuestions(request);

        // Assert
        var okResult = Assert.IsType<OkObjectResult>(result.Result);
        var response = Assert.IsType<AIProviderResponse<List<GeneratedQuestion>>>(okResult.Value);
        Assert.True(response.Success);
        Assert.Single(response.Data);
        Assert.Equal("OpenAI", response.Provider);
    }

    [Fact]
    public async Task GenerateQuestions_WithFailedResponse_ReturnsBadRequest()
    {
        // Arrange
        var request = new QuestionGenerationRequest
        {
            AIProvider = "OpenAI"
        };

        var failedResponse = new AIProviderResponse<List<GeneratedQuestion>>
        {
            Success = false,
            ErrorMessage = "API key not configured",
            Provider = "OpenAI"
        };

        _mockAIService.Setup(s => s.GenerateQuestionsAsync(request, _testUserId))
            .ReturnsAsync(failedResponse);

        // Act
        var result = await _controller.GenerateQuestions(request);

        // Assert
        var badRequestResult = Assert.IsType<BadRequestObjectResult>(result.Result);
        var response = Assert.IsType<AIProviderResponse<List<GeneratedQuestion>>>(badRequestResult.Value);
        Assert.False(response.Success);
        Assert.Equal("API key not configured", response.ErrorMessage);
    }

    [Fact]
    public async Task GenerateFollowUpQuestions_WithValidContext_ReturnsOkResult()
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

        var expectedResponse = new AIProviderResponse<List<GeneratedQuestion>>
        {
            Success = true,
            Data = new List<GeneratedQuestion>
            {
                new GeneratedQuestion
                {
                    QuestionText = "Can you explain the different types of dependency injection?",
                    Technology = "C#",
                    Difficulty = DifficultyLevel.Medium,
                    Type = QuestionType.Technical
                }
            },
            TokensUsed = 80,
            EstimatedCost = 0.008m,
            Provider = "OpenAI"
        };

        _mockAIService.Setup(s => s.GenerateFollowUpQuestionsAsync(context, _testUserId))
            .ReturnsAsync(expectedResponse);

        // Act
        var result = await _controller.GenerateFollowUpQuestions(context);

        // Assert
        var okResult = Assert.IsType<OkObjectResult>(result.Result);
        var response = Assert.IsType<AIProviderResponse<List<GeneratedQuestion>>>(okResult.Value);
        Assert.True(response.Success);
        Assert.Single(response.Data);
    }

    [Fact]
    public async Task AssessCandidate_WithValidData_ReturnsOkResult()
    {
        // Arrange
        var assessmentRequest = new CandidateAssessmentRequest
        {
            Transcription = "Candidate discussed dependency injection and SOLID principles...",
            Context = new AssessmentContext
            {
                InterviewId = Guid.NewGuid(),
                Technologies = new List<string> { "C#", ".NET" },
                ExperienceLevel = ExperienceLevel.Mid,
                JobDescription = "Senior .NET Developer position"
            }
        };

        var expectedResponse = new AIProviderResponse<AIAssessment>
        {
            Success = true,
            Data = new AIAssessment
            {
                TechnicalScore = 8,
                CommunicationScore = 7,
                ProblemSolvingScore = 8,
                OverallScore = 8,
                TechnicalFeedback = "Strong understanding of .NET concepts",
                CommunicationFeedback = "Clear and articulate responses",
                OverallRecommendation = "Hire"
            },
            TokensUsed = 200,
            EstimatedCost = 0.02m,
            Provider = "OpenAI"
        };

        _mockAIService.Setup(s => s.AssessCandidateAsync(
            assessmentRequest.Transcription, 
            assessmentRequest.Context, 
            _testUserId))
            .ReturnsAsync(expectedResponse);

        // Act
        var result = await _controller.AssessCandidate(assessmentRequest);

        // Assert
        var okResult = Assert.IsType<OkObjectResult>(result.Result);
        var response = Assert.IsType<AIProviderResponse<AIAssessment>>(okResult.Value);
        Assert.True(response.Success);
        Assert.NotNull(response.Data);
        Assert.Equal(8, response.Data.TechnicalScore);
        Assert.Equal("Hire", response.Data.OverallRecommendation);
    }

    [Fact]
    public async Task GetAvailableProviders_ReturnsOkResult()
    {
        // Arrange
        var expectedProviders = new List<string> { "OpenAI", "Claude", "Gemini" };
        _mockAIService.Setup(s => s.GetAvailableProvidersAsync())
            .ReturnsAsync(expectedProviders);

        // Act
        var result = await _controller.GetAvailableProviders();

        // Assert
        var okResult = Assert.IsType<OkObjectResult>(result.Result);
        var providers = Assert.IsType<List<string>>(okResult.Value);
        Assert.Equal(3, providers.Count);
        Assert.Contains("OpenAI", providers);
        Assert.Contains("Claude", providers);
        Assert.Contains("Gemini", providers);
    }

    [Fact]
    public async Task CheckUsageQuota_WithAvailableQuota_ReturnsTrue()
    {
        // Arrange
        var provider = "OpenAI";
        _mockAIService.Setup(s => s.CheckUsageQuotaAsync(_testUserId, provider))
            .ReturnsAsync(true);

        // Act
        var result = await _controller.CheckUsageQuota(provider);

        // Assert
        var okResult = Assert.IsType<OkObjectResult>(result.Result);
        var response = okResult.Value;
        Assert.NotNull(response);
        
        // Use reflection to check the anonymous object properties
        var hasQuotaProperty = response.GetType().GetProperty("hasQuota");
        var providerProperty = response.GetType().GetProperty("provider");
        
        Assert.NotNull(hasQuotaProperty);
        Assert.NotNull(providerProperty);
        Assert.True((bool)hasQuotaProperty.GetValue(response));
        Assert.Equal(provider, (string)providerProperty.GetValue(response));
    }

    [Fact]
    public async Task GetUsageStats_AsHR_ReturnsUserStats()
    {
        // Arrange
        var expectedStats = new AIUsageStats
        {
            Provider = "OpenAI",
            TotalRequests = 10,
            TotalTokens = 1000,
            TotalCost = 0.10m,
            PeriodStart = DateTime.UtcNow.AddDays(-7),
            PeriodEnd = DateTime.UtcNow
        };

        _mockAIService.Setup(s => s.GetUsageStatsAsync(_testUserId, null, null, null))
            .ReturnsAsync(expectedStats);

        // Act
        var result = await _controller.GetUsageStats();

        // Assert
        var okResult = Assert.IsType<OkObjectResult>(result.Result);
        var stats = Assert.IsType<AIUsageStats>(okResult.Value);
        Assert.Equal(10, stats.TotalRequests);
        Assert.Equal(1000, stats.TotalTokens);
        Assert.Equal(0.10m, stats.TotalCost);
    }

    [Fact]
    public async Task ConfigureProvider_AsSuperAdmin_ReturnsOkResult()
    {
        // Arrange
        // Update user role to SuperAdmin
        var claims = new List<Claim>
        {
            new Claim(ClaimTypes.NameIdentifier, _testUserId.ToString()),
            new Claim(ClaimTypes.Role, "SuperAdmin")
        };
        var identity = new ClaimsIdentity(claims, "TestAuthType");
        var claimsPrincipal = new ClaimsPrincipal(identity);

        _controller.ControllerContext.HttpContext.User = claimsPrincipal;

        var configuration = new AIConfigurationDto
        {
            ProviderName = "OpenAI",
            ApiKey = "test-api-key",
            Configuration = new Dictionary<string, object> { { "Model", "gpt-3.5-turbo" } },
            IsActive = true,
            DailyLimit = 1000
        };

        var expectedResult = new AIConfigurationDto
        {
            Id = Guid.NewGuid(),
            ProviderName = "OpenAI",
            ApiKey = "test-api-key",
            Configuration = new Dictionary<string, object> { { "Model", "gpt-3.5-turbo" } },
            IsActive = true,
            DailyLimit = 1000,
            CreatedBy = _testUserId,
            CreatedAt = DateTime.UtcNow
        };

        _mockConfigurationService.Setup(s => s.SaveConfigurationAsync(It.IsAny<AIConfigurationDto>()))
            .ReturnsAsync(expectedResult);

        // Act
        var result = await _controller.ConfigureProvider(configuration);

        // Assert
        var okResult = Assert.IsType<OkObjectResult>(result.Result);
        var response = Assert.IsType<AIConfigurationDto>(okResult.Value);
        Assert.Equal("OpenAI", response.ProviderName);
        Assert.True(response.IsActive);
        Assert.Equal(1000, response.DailyLimit);
    }

    [Fact]
    public async Task ValidateApiKey_WithValidKey_ReturnsTrue()
    {
        // Arrange
        // Update user role to SuperAdmin
        var claims = new List<Claim>
        {
            new Claim(ClaimTypes.NameIdentifier, _testUserId.ToString()),
            new Claim(ClaimTypes.Role, "SuperAdmin")
        };
        var identity = new ClaimsIdentity(claims, "TestAuthType");
        var claimsPrincipal = new ClaimsPrincipal(identity);

        _controller.ControllerContext.HttpContext.User = claimsPrincipal;

        var request = new ApiKeyValidationRequest
        {
            Provider = "OpenAI",
            ApiKey = "valid-api-key"
        };

        _mockAIService.Setup(s => s.ValidateApiKeyAsync("OpenAI", "valid-api-key"))
            .ReturnsAsync(true);

        // Act
        var result = await _controller.ValidateApiKey(request);

        // Assert
        var okResult = Assert.IsType<OkObjectResult>(result.Result);
        var response = okResult.Value;
        Assert.NotNull(response);
        
        // Use reflection to check the anonymous object properties
        var isValidProperty = response.GetType().GetProperty("isValid");
        var providerProperty = response.GetType().GetProperty("provider");
        
        Assert.NotNull(isValidProperty);
        Assert.NotNull(providerProperty);
        Assert.True((bool)isValidProperty.GetValue(response));
        Assert.Equal("OpenAI", (string)providerProperty.GetValue(response));
    }

    [Fact]
    public async Task GetConfigurations_AsSuperAdmin_ReturnsConfigurations()
    {
        // Arrange
        // Update user role to SuperAdmin
        var claims = new List<Claim>
        {
            new Claim(ClaimTypes.NameIdentifier, _testUserId.ToString()),
            new Claim(ClaimTypes.Role, "SuperAdmin")
        };
        var identity = new ClaimsIdentity(claims, "TestAuthType");
        var claimsPrincipal = new ClaimsPrincipal(identity);

        _controller.ControllerContext.HttpContext.User = claimsPrincipal;

        var expectedConfigurations = new List<AIConfigurationDto>
        {
            new AIConfigurationDto
            {
                Id = Guid.NewGuid(),
                ProviderName = "OpenAI",
                ApiKey = "test-key",
                IsActive = true,
                DailyLimit = 1000
            },
            new AIConfigurationDto
            {
                Id = Guid.NewGuid(),
                ProviderName = "Claude",
                ApiKey = "another-key",
                IsActive = false,
                DailyLimit = 500
            }
        };

        _mockConfigurationService.Setup(s => s.GetActiveConfigurationsAsync())
            .ReturnsAsync(expectedConfigurations);

        // Act
        var result = await _controller.GetConfigurations();

        // Assert
        var okResult = Assert.IsType<OkObjectResult>(result.Result);
        var configurations = Assert.IsType<List<AIConfigurationDto>>(okResult.Value);
        Assert.Equal(2, configurations.Count);
        
        // Verify API keys are masked
        Assert.All(configurations, config => 
            Assert.Equal("***CONFIGURED***", config.ApiKey));
    }
}