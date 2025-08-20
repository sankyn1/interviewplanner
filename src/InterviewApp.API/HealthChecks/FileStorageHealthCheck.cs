using Microsoft.Extensions.Diagnostics.HealthChecks;
using InterviewApp.Core.Interfaces;

namespace InterviewApp.API.HealthChecks;

public class FileStorageHealthCheck : IHealthCheck
{
    private readonly IFileStorageService _fileStorageService;
    private readonly ILogger<FileStorageHealthCheck> _logger;

    public FileStorageHealthCheck(IFileStorageService fileStorageService, ILogger<FileStorageHealthCheck> logger)
    {
        _fileStorageService = fileStorageService;
        _logger = logger;
    }

    public async Task<HealthCheckResult> CheckHealthAsync(HealthCheckContext context, CancellationToken cancellationToken = default)
    {
        try
        {
            // Test file storage connectivity by attempting to list containers/buckets
            var isHealthy = await _fileStorageService.IsHealthyAsync();
            
            var data = new Dictionary<string, object>
            {
                ["storageType"] = _fileStorageService.GetType().Name,
                ["timestamp"] = DateTime.UtcNow
            };

            return isHealthy 
                ? HealthCheckResult.Healthy("File storage is accessible", data)
                : HealthCheckResult.Unhealthy("File storage is not accessible", null, data);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "File storage health check failed");
            return HealthCheckResult.Unhealthy("File storage is not accessible", ex);
        }
    }
}