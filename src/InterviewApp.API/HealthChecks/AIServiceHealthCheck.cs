using Microsoft.Extensions.Diagnostics.HealthChecks;
using InterviewApp.Core.Interfaces;

namespace InterviewApp.API.HealthChecks;

public class AIServiceHealthCheck : IHealthCheck
{
    private readonly IAIService _aiService;
    private readonly ILogger<AIServiceHealthCheck> _logger;

    public AIServiceHealthCheck(IAIService aiService, ILogger<AIServiceHealthCheck> logger)
    {
        _aiService = aiService;
        _logger = logger;
    }

    public async Task<HealthCheckResult> CheckHealthAsync(HealthCheckContext context, CancellationToken cancellationToken = default)
    {
        try
        {
            // Test AI service availability by checking configured providers
            var availableProviders = await _aiService.GetAvailableProvidersAsync();
            
            var data = new Dictionary<string, object>
            {
                ["availableProviders"] = availableProviders,
                ["providerCount"] = availableProviders.Count(),
                ["timestamp"] = DateTime.UtcNow
            };

            if (!availableProviders.Any())
            {
                return HealthCheckResult.Degraded("No AI providers are configured", null, data);
            }

            return HealthCheckResult.Healthy("AI services are available", data);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "AI service health check failed");
            return HealthCheckResult.Unhealthy("AI services are not available", ex);
        }
    }
}