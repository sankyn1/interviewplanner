using InterviewApp.Core.DTOs;
using InterviewApp.Core.Entities;
using InterviewApp.Infrastructure.Data;
using InterviewApp.Infrastructure.Services;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Moq;
using Xunit;

namespace InterviewApp.Tests.Services;

public class AIConfigurationServiceTests : IDisposable
{
    private readonly ApplicationDbContext _context;
    private readonly AIConfigurationService _service;
    private readonly Mock<IConfiguration> _mockConfiguration;

    public AIConfigurationServiceTests()
    {
        var options = new DbContextOptionsBuilder<ApplicationDbContext>()
            .UseInMemoryDatabase(databaseName: Guid.NewGuid().ToString())
            .Options;

        _context = new ApplicationDbContext(options);
        _mockConfiguration = new Mock<IConfiguration>();
        _mockConfiguration.Setup(c => c["Encryption:Key"]).Returns("TestEncryptionKey123456789012");
        
        _service = new AIConfigurationService(_context, _mockConfiguration.Object);
    }

    [Fact]
    public async Task SaveConfigurationAsync_NewConfiguration_CreatesSuccessfully()
    {
        // Arrange
        var configDto = new AIConfigurationDto
        {
            ProviderName = "OpenAI",
            ApiKey = "test-api-key",
            Configuration = new Dictionary<string, object> { { "Model", "gpt-3.5-turbo" } },
            IsActive = true,
            DailyLimit = 1000,
            CreatedBy = Guid.NewGuid()
        };

        // Act
        var result = await _service.SaveConfigurationAsync(configDto);

        // Assert
        Assert.NotEqual(Guid.Empty, result.Id);
        Assert.Equal("OpenAI", result.ProviderName);
        Assert.Equal("test-api-key", result.ApiKey);
        Assert.True(result.IsActive);
        Assert.Equal(1000, result.DailyLimit);

        var savedConfig = await _context.AIConfigurations.FirstOrDefaultAsync(c => c.ProviderName == "OpenAI");
        Assert.NotNull(savedConfig);
        Assert.NotEqual("test-api-key", savedConfig.EncryptedApiKey); // Should be encrypted
    }

    [Fact]
    public async Task SaveConfigurationAsync_ExistingConfiguration_UpdatesSuccessfully()
    {
        // Arrange
        var existingConfig = new AIConfiguration
        {
            Id = Guid.NewGuid(),
            ProviderName = "OpenAI",
            EncryptedApiKey = "encrypted-old-key",
            Configuration = "{}",
            IsActive = true,
            DailyLimit = 500,
            CreatedBy = Guid.NewGuid(),
            CreatedAt = DateTime.UtcNow
        };

        _context.AIConfigurations.Add(existingConfig);
        await _context.SaveChangesAsync();

        var updateDto = new AIConfigurationDto
        {
            ProviderName = "OpenAI",
            ApiKey = "new-api-key",
            Configuration = new Dictionary<string, object> { { "Model", "gpt-4" } },
            IsActive = false,
            DailyLimit = 2000,
            CreatedBy = existingConfig.CreatedBy
        };

        // Act
        var result = await _service.SaveConfigurationAsync(updateDto);

        // Assert
        Assert.Equal(existingConfig.Id, result.Id);
        Assert.Equal("OpenAI", result.ProviderName);
        Assert.Equal("new-api-key", result.ApiKey);
        Assert.False(result.IsActive);
        Assert.Equal(2000, result.DailyLimit);
    }

    [Fact]
    public async Task GetConfigurationAsync_ExistingProvider_ReturnsConfiguration()
    {
        // Arrange
        var config = new AIConfiguration
        {
            Id = Guid.NewGuid(),
            ProviderName = "Claude",
            EncryptedApiKey = "encrypted-key",
            Configuration = "{\"Model\":\"claude-3-haiku\"}",
            IsActive = true,
            DailyLimit = 800,
            CreatedBy = Guid.NewGuid(),
            CreatedAt = DateTime.UtcNow
        };

        _context.AIConfigurations.Add(config);
        await _context.SaveChangesAsync();

        // Act
        var result = await _service.GetConfigurationAsync("Claude");

        // Assert
        Assert.NotNull(result);
        Assert.Equal("Claude", result.ProviderName);
        Assert.True(result.IsActive);
        Assert.Equal(800, result.DailyLimit);
    }

    [Fact]
    public async Task GetConfigurationAsync_NonExistentProvider_ReturnsNull()
    {
        // Act
        var result = await _service.GetConfigurationAsync("NonExistent");

        // Assert
        Assert.Null(result);
    }

    [Fact]
    public async Task GetActiveConfigurationsAsync_ReturnsOnlyActiveConfigurations()
    {
        // Arrange
        var activeConfig = new AIConfiguration
        {
            Id = Guid.NewGuid(),
            ProviderName = "OpenAI",
            EncryptedApiKey = "encrypted-key-1",
            Configuration = "{}",
            IsActive = true,
            DailyLimit = 1000,
            CreatedBy = Guid.NewGuid(),
            CreatedAt = DateTime.UtcNow
        };

        var inactiveConfig = new AIConfiguration
        {
            Id = Guid.NewGuid(),
            ProviderName = "Claude",
            EncryptedApiKey = "encrypted-key-2",
            Configuration = "{}",
            IsActive = false,
            DailyLimit = 500,
            CreatedBy = Guid.NewGuid(),
            CreatedAt = DateTime.UtcNow
        };

        _context.AIConfigurations.AddRange(activeConfig, inactiveConfig);
        await _context.SaveChangesAsync();

        // Act
        var result = await _service.GetActiveConfigurationsAsync();

        // Assert
        Assert.Single(result);
        Assert.Equal("OpenAI", result.First().ProviderName);
        Assert.True(result.First().IsActive);
    }

    [Fact]
    public async Task DeleteConfigurationAsync_ExistingConfiguration_DeletesSuccessfully()
    {
        // Arrange
        var config = new AIConfiguration
        {
            Id = Guid.NewGuid(),
            ProviderName = "Gemini",
            EncryptedApiKey = "encrypted-key",
            Configuration = "{}",
            IsActive = true,
            DailyLimit = 1000,
            CreatedBy = Guid.NewGuid(),
            CreatedAt = DateTime.UtcNow
        };

        _context.AIConfigurations.Add(config);
        await _context.SaveChangesAsync();

        // Act
        var result = await _service.DeleteConfigurationAsync(config.Id);

        // Assert
        Assert.True(result);
        var deletedConfig = await _context.AIConfigurations.FindAsync(config.Id);
        Assert.Null(deletedConfig);
    }

    [Fact]
    public async Task ToggleConfigurationAsync_ExistingConfiguration_TogglesSuccessfully()
    {
        // Arrange
        var config = new AIConfiguration
        {
            Id = Guid.NewGuid(),
            ProviderName = "Ollama",
            EncryptedApiKey = "encrypted-key",
            Configuration = "{}",
            IsActive = true,
            DailyLimit = 1000,
            CreatedBy = Guid.NewGuid(),
            CreatedAt = DateTime.UtcNow
        };

        _context.AIConfigurations.Add(config);
        await _context.SaveChangesAsync();

        // Act
        var result = await _service.ToggleConfigurationAsync(config.Id, false);

        // Assert
        Assert.True(result);
        var updatedConfig = await _context.AIConfigurations.FindAsync(config.Id);
        Assert.NotNull(updatedConfig);
        Assert.False(updatedConfig.IsActive);
    }

    [Fact]
    public async Task LogUsageAsync_ValidData_LogsSuccessfully()
    {
        // Arrange
        var userId = Guid.NewGuid();
        var provider = "OpenAI";
        var operationType = "QuestionGeneration";
        var tokensUsed = 150;
        var cost = 0.015m;

        // Act
        await _service.LogUsageAsync(userId, provider, operationType, tokensUsed, cost);

        // Assert
        var logEntry = await _context.AIUsageLogs.FirstOrDefaultAsync();
        Assert.NotNull(logEntry);
        Assert.Equal(userId, logEntry.UserId);
        Assert.Equal(provider, logEntry.AIProvider);
        Assert.Equal(operationType, logEntry.OperationType);
        Assert.Equal(tokensUsed, logEntry.TokensUsed);
        Assert.Equal(cost, logEntry.Cost);
    }

    [Fact]
    public async Task CheckDailyLimitAsync_WithinLimit_ReturnsTrue()
    {
        // Arrange
        var userId = Guid.NewGuid();
        var provider = "OpenAI";
        
        var config = new AIConfiguration
        {
            Id = Guid.NewGuid(),
            ProviderName = provider,
            EncryptedApiKey = "encrypted-key",
            Configuration = "{}",
            IsActive = true,
            DailyLimit = 1000,
            CreatedBy = Guid.NewGuid(),
            CreatedAt = DateTime.UtcNow
        };

        var usageLog = new AIUsageLog
        {
            Id = Guid.NewGuid(),
            UserId = userId,
            AIProvider = provider,
            OperationType = "QuestionGeneration",
            TokensUsed = 500,
            Cost = 0.05m,
            CreatedAt = DateTime.UtcNow
        };

        _context.AIConfigurations.Add(config);
        _context.AIUsageLogs.Add(usageLog);
        await _context.SaveChangesAsync();

        // Act
        var result = await _service.CheckDailyLimitAsync(userId, provider);

        // Assert
        Assert.True(result);
    }

    [Fact]
    public async Task CheckDailyLimitAsync_ExceededLimit_ReturnsFalse()
    {
        // Arrange
        var userId = Guid.NewGuid();
        var provider = "OpenAI";
        
        var config = new AIConfiguration
        {
            Id = Guid.NewGuid(),
            ProviderName = provider,
            EncryptedApiKey = "encrypted-key",
            Configuration = "{}",
            IsActive = true,
            DailyLimit = 500,
            CreatedBy = Guid.NewGuid(),
            CreatedAt = DateTime.UtcNow
        };

        var usageLog = new AIUsageLog
        {
            Id = Guid.NewGuid(),
            UserId = userId,
            AIProvider = provider,
            OperationType = "QuestionGeneration",
            TokensUsed = 600,
            Cost = 0.06m,
            CreatedAt = DateTime.UtcNow
        };

        _context.AIConfigurations.Add(config);
        _context.AIUsageLogs.Add(usageLog);
        await _context.SaveChangesAsync();

        // Act
        var result = await _service.CheckDailyLimitAsync(userId, provider);

        // Assert
        Assert.False(result);
    }

    [Fact]
    public async Task GetUsageStatsAsync_WithValidData_ReturnsCorrectStats()
    {
        // Arrange
        var userId = Guid.NewGuid();
        var provider = "OpenAI";
        var startDate = DateTime.UtcNow.AddDays(-7);
        var endDate = DateTime.UtcNow;

        var usageLogs = new List<AIUsageLog>
        {
            new AIUsageLog
            {
                Id = Guid.NewGuid(),
                UserId = userId,
                AIProvider = provider,
                OperationType = "QuestionGeneration",
                TokensUsed = 100,
                Cost = 0.01m,
                CreatedAt = DateTime.UtcNow.AddDays(-3)
            },
            new AIUsageLog
            {
                Id = Guid.NewGuid(),
                UserId = userId,
                AIProvider = provider,
                OperationType = "CandidateAssessment",
                TokensUsed = 200,
                Cost = 0.02m,
                CreatedAt = DateTime.UtcNow.AddDays(-1)
            }
        };

        _context.AIUsageLogs.AddRange(usageLogs);
        await _context.SaveChangesAsync();

        // Act
        var result = await _service.GetUsageStatsAsync(userId, provider, startDate, endDate);

        // Assert
        Assert.Equal(provider, result.Provider);
        Assert.Equal(2, result.TotalRequests);
        Assert.Equal(300, result.TotalTokens);
        Assert.Equal(0.03m, result.TotalCost);
        Assert.Equal(2, result.OperationCounts.Count);
        Assert.Equal(1, result.OperationCounts["QuestionGeneration"]);
        Assert.Equal(1, result.OperationCounts["CandidateAssessment"]);
    }

    public void Dispose()
    {
        _context.Dispose();
    }
}