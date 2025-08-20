using InterviewApp.Core.DTOs;
using InterviewApp.Core.Entities;

namespace InterviewApp.Core.Interfaces;

public interface IAIConfigurationService
{
    /// <summary>
    /// Create or update AI configuration
    /// </summary>
    Task<AIConfigurationDto> SaveConfigurationAsync(AIConfigurationDto configuration);

    /// <summary>
    /// Get AI configuration by provider name
    /// </summary>
    Task<AIConfigurationDto?> GetConfigurationAsync(string providerName);

    /// <summary>
    /// Get all active AI configurations
    /// </summary>
    Task<List<AIConfigurationDto>> GetActiveConfigurationsAsync();

    /// <summary>
    /// Delete AI configuration
    /// </summary>
    Task<bool> DeleteConfigurationAsync(Guid configurationId);

    /// <summary>
    /// Toggle configuration active status
    /// </summary>
    Task<bool> ToggleConfigurationAsync(Guid configurationId, bool isActive);

    /// <summary>
    /// Log AI usage
    /// </summary>
    Task LogUsageAsync(Guid userId, string provider, string operationType, int tokensUsed, decimal cost);

    /// <summary>
    /// Get usage logs for a user
    /// </summary>
    Task<List<AIUsageLogDto>> GetUsageLogsAsync(Guid userId, DateTime? startDate = null, DateTime? endDate = null);

    /// <summary>
    /// Check daily usage limit for a user and provider
    /// </summary>
    Task<bool> CheckDailyLimitAsync(Guid userId, string provider);

    /// <summary>
    /// Get usage statistics
    /// </summary>
    Task<AIUsageStats> GetUsageStatsAsync(Guid? userId = null, string? provider = null, DateTime? startDate = null, DateTime? endDate = null);
}