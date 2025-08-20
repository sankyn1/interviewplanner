using InterviewApp.Core.DTOs;

namespace InterviewApp.Core.Interfaces;

public interface IAIService
{
    /// <summary>
    /// Generate interview questions based on candidate data and requirements
    /// </summary>
    Task<AIProviderResponse<List<GeneratedQuestion>>> GenerateQuestionsAsync(QuestionGenerationRequest request, Guid userId);

    /// <summary>
    /// Generate follow-up questions based on interview context
    /// </summary>
    Task<AIProviderResponse<List<GeneratedQuestion>>> GenerateFollowUpQuestionsAsync(InterviewContext context, Guid userId);

    /// <summary>
    /// Assess candidate performance from interview transcription
    /// </summary>
    Task<AIProviderResponse<AIAssessment>> AssessCandidateAsync(string transcription, AssessmentContext context, Guid userId);

    /// <summary>
    /// Validate API key for a specific provider
    /// </summary>
    Task<bool> ValidateApiKeyAsync(string provider, string apiKey);

    /// <summary>
    /// Get available AI providers
    /// </summary>
    Task<List<string>> GetAvailableProvidersAsync();

    /// <summary>
    /// Check if user has remaining quota for AI operations
    /// </summary>
    Task<bool> CheckUsageQuotaAsync(Guid userId, string provider);

    /// <summary>
    /// Get usage statistics for a user or provider
    /// </summary>
    Task<AIUsageStats> GetUsageStatsAsync(Guid? userId = null, string? provider = null, DateTime? startDate = null, DateTime? endDate = null);
}