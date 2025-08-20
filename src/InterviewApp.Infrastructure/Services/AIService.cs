using InterviewApp.Core.DTOs;
using InterviewApp.Core.Interfaces;
using InterviewApp.Infrastructure.Services.AIProviders;
using Microsoft.Extensions.Logging;

namespace InterviewApp.Infrastructure.Services;

public class AIService : IAIService
{
    private readonly IAIConfigurationService _configurationService;
    private readonly Dictionary<string, IAIProvider> _providers;
    private readonly ILogger<AIService> _logger;

    public AIService(
        IAIConfigurationService configurationService,
        IEnumerable<IAIProvider> providers,
        ILogger<AIService> logger)
    {
        _configurationService = configurationService;
        _providers = providers.ToDictionary(p => p.ProviderName, p => p);
        _logger = logger;
    }

    public async Task<AIProviderResponse<List<GeneratedQuestion>>> GenerateQuestionsAsync(QuestionGenerationRequest request, Guid userId)
    {
        try
        {
            // Check usage quota
            if (!await CheckUsageQuotaAsync(userId, request.AIProvider))
            {
                return new AIProviderResponse<List<GeneratedQuestion>>
                {
                    Success = false,
                    ErrorMessage = "Daily usage limit exceeded for this AI provider",
                    Provider = request.AIProvider
                };
            }

            // Get provider
            var provider = await GetProviderAsync(request.AIProvider);
            if (provider == null)
            {
                return new AIProviderResponse<List<GeneratedQuestion>>
                {
                    Success = false,
                    ErrorMessage = $"AI provider '{request.AIProvider}' not available or not configured",
                    Provider = request.AIProvider
                };
            }

            // Generate questions
            var response = await provider.GenerateQuestionsAsync(request);

            // Log usage
            if (response.Success)
            {
                await _configurationService.LogUsageAsync(
                    userId, 
                    request.AIProvider, 
                    "QuestionGeneration", 
                    response.TokensUsed, 
                    response.EstimatedCost);
            }

            return response;
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error generating questions with provider {Provider}", request.AIProvider);
            return new AIProviderResponse<List<GeneratedQuestion>>
            {
                Success = false,
                ErrorMessage = "An error occurred while generating questions",
                Provider = request.AIProvider
            };
        }
    }

    public async Task<AIProviderResponse<List<GeneratedQuestion>>> GenerateFollowUpQuestionsAsync(InterviewContext context, Guid userId)
    {
        try
        {
            // Try to get the preferred provider from configuration or use the first available
            var availableProviders = await GetAvailableProvidersAsync();
            if (!availableProviders.Any())
            {
                return new AIProviderResponse<List<GeneratedQuestion>>
                {
                    Success = false,
                    ErrorMessage = "No AI providers available",
                    Provider = "None"
                };
            }

            var providerName = availableProviders.First();

            // Check usage quota
            if (!await CheckUsageQuotaAsync(userId, providerName))
            {
                return new AIProviderResponse<List<GeneratedQuestion>>
                {
                    Success = false,
                    ErrorMessage = "Daily usage limit exceeded for available AI providers",
                    Provider = providerName
                };
            }

            // Get provider
            var provider = await GetProviderAsync(providerName);
            if (provider == null)
            {
                return new AIProviderResponse<List<GeneratedQuestion>>
                {
                    Success = false,
                    ErrorMessage = $"AI provider '{providerName}' not available",
                    Provider = providerName
                };
            }

            // Generate follow-up questions
            var response = await provider.GenerateFollowUpQuestionsAsync(context);

            // Log usage
            if (response.Success)
            {
                await _configurationService.LogUsageAsync(
                    userId, 
                    providerName, 
                    "FollowUpGeneration", 
                    response.TokensUsed, 
                    response.EstimatedCost);
            }

            return response;
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error generating follow-up questions");
            return new AIProviderResponse<List<GeneratedQuestion>>
            {
                Success = false,
                ErrorMessage = "An error occurred while generating follow-up questions",
                Provider = "Unknown"
            };
        }
    }

    public async Task<AIProviderResponse<AIAssessment>> AssessCandidateAsync(string transcription, AssessmentContext context, Guid userId)
    {
        try
        {
            // Try to get the preferred provider from configuration or use the first available
            var availableProviders = await GetAvailableProvidersAsync();
            if (!availableProviders.Any())
            {
                return new AIProviderResponse<AIAssessment>
                {
                    Success = false,
                    ErrorMessage = "No AI providers available",
                    Provider = "None"
                };
            }

            var providerName = availableProviders.First();

            // Check usage quota
            if (!await CheckUsageQuotaAsync(userId, providerName))
            {
                return new AIProviderResponse<AIAssessment>
                {
                    Success = false,
                    ErrorMessage = "Daily usage limit exceeded for available AI providers",
                    Provider = providerName
                };
            }

            // Get provider
            var provider = await GetProviderAsync(providerName);
            if (provider == null)
            {
                return new AIProviderResponse<AIAssessment>
                {
                    Success = false,
                    ErrorMessage = $"AI provider '{providerName}' not available",
                    Provider = providerName
                };
            }

            // Assess candidate
            var response = await provider.AssessCandidateAsync(transcription, context);

            // Log usage
            if (response.Success)
            {
                await _configurationService.LogUsageAsync(
                    userId, 
                    providerName, 
                    "CandidateAssessment", 
                    response.TokensUsed, 
                    response.EstimatedCost);
            }

            return response;
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error assessing candidate");
            return new AIProviderResponse<AIAssessment>
            {
                Success = false,
                ErrorMessage = "An error occurred while assessing candidate",
                Provider = "Unknown"
            };
        }
    }

    public async Task<bool> ValidateApiKeyAsync(string provider, string apiKey)
    {
        try
        {
            if (!_providers.TryGetValue(provider, out var aiProvider))
            {
                return false;
            }

            return await aiProvider.ValidateApiKeyAsync(apiKey);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error validating API key for provider {Provider}", provider);
            return false;
        }
    }

    public async Task<List<string>> GetAvailableProvidersAsync()
    {
        try
        {
            var activeConfigurations = await _configurationService.GetActiveConfigurationsAsync();
            var availableProviders = new List<string>();

            foreach (var config in activeConfigurations)
            {
                if (_providers.TryGetValue(config.ProviderName, out var provider))
                {
                    // Initialize provider with configuration
                    var providerConfig = new Dictionary<string, object>(config.Configuration)
                    {
                        ["ApiKey"] = config.ApiKey
                    };
                    provider.Initialize(providerConfig);

                    if (provider.IsAvailable)
                    {
                        availableProviders.Add(config.ProviderName);
                    }
                }
            }

            return availableProviders;
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error getting available providers");
            return new List<string>();
        }
    }

    public async Task<bool> CheckUsageQuotaAsync(Guid userId, string provider)
    {
        try
        {
            return await _configurationService.CheckDailyLimitAsync(userId, provider);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error checking usage quota for user {UserId} and provider {Provider}", userId, provider);
            return false;
        }
    }

    public async Task<AIUsageStats> GetUsageStatsAsync(Guid? userId = null, string? provider = null, DateTime? startDate = null, DateTime? endDate = null)
    {
        try
        {
            return await _configurationService.GetUsageStatsAsync(userId, provider, startDate, endDate);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error getting usage stats");
            return new AIUsageStats
            {
                Provider = provider ?? "Unknown",
                TotalRequests = 0,
                TotalTokens = 0,
                TotalCost = 0,
                PeriodStart = startDate ?? DateTime.UtcNow,
                PeriodEnd = endDate ?? DateTime.UtcNow
            };
        }
    }

    private async Task<IAIProvider?> GetProviderAsync(string providerName)
    {
        try
        {
            if (!_providers.TryGetValue(providerName, out var provider))
            {
                return null;
            }

            var configuration = await _configurationService.GetConfigurationAsync(providerName);
            if (configuration == null || !configuration.IsActive)
            {
                return null;
            }

            // Initialize provider with configuration
            var providerConfig = new Dictionary<string, object>(configuration.Configuration)
            {
                ["ApiKey"] = configuration.ApiKey
            };

            // Add base URL for Ollama
            if (providerName == "Ollama" && !providerConfig.ContainsKey("BaseUrl"))
            {
                providerConfig["BaseUrl"] = "http://localhost:11434";
            }

            provider.Initialize(providerConfig);

            return provider.IsAvailable ? provider : null;
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error getting provider {ProviderName}", providerName);
            return null;
        }
    }
}