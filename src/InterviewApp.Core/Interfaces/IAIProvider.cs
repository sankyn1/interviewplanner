using InterviewApp.Core.DTOs;

namespace InterviewApp.Core.Interfaces;

public interface IAIProvider
{
    string ProviderName { get; }
    
    /// <summary>
    /// Initialize the provider with configuration
    /// </summary>
    void Initialize(Dictionary<string, object> configuration);

    /// <summary>
    /// Generate questions based on the request
    /// </summary>
    Task<AIProviderResponse<List<GeneratedQuestion>>> GenerateQuestionsAsync(QuestionGenerationRequest request);

    /// <summary>
    /// Generate follow-up questions based on context
    /// </summary>
    Task<AIProviderResponse<List<GeneratedQuestion>>> GenerateFollowUpQuestionsAsync(InterviewContext context);

    /// <summary>
    /// Assess candidate performance from transcription
    /// </summary>
    Task<AIProviderResponse<AIAssessment>> AssessCandidateAsync(string transcription, AssessmentContext context);

    /// <summary>
    /// Validate the API key
    /// </summary>
    Task<bool> ValidateApiKeyAsync(string apiKey);

    /// <summary>
    /// Check if the provider is available and configured
    /// </summary>
    bool IsAvailable { get; }
}