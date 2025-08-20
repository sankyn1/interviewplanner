using InterviewApp.Core.Interfaces;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Configuration;

namespace InterviewApp.Infrastructure.Services;

public class ErrorReportingService : IErrorReportingService
{
    private readonly ILogger<ErrorReportingService> _logger;
    private readonly IConfiguration _configuration;
    private readonly IEmailService _emailService;

    public ErrorReportingService(
        ILogger<ErrorReportingService> logger,
        IConfiguration configuration,
        IEmailService emailService)
    {
        _logger = logger;
        _configuration = configuration;
        _emailService = emailService;
    }

    public async Task ReportErrorAsync(Exception exception, Dictionary<string, object>? context = null)
    {
        var errorId = Guid.NewGuid().ToString();
        
        _logger.LogError(exception, "Error reported with ID {ErrorId}. Context: {@Context}", errorId, context);

        // In a production environment, you might want to send this to external services like:
        // - Sentry
        // - Application Insights
        // - Datadog
        // - Custom monitoring solution

        await SendErrorNotificationIfConfiguredAsync(exception, context, "ERROR", errorId);
    }

    public async Task ReportCriticalErrorAsync(Exception exception, Dictionary<string, object>? context = null)
    {
        var errorId = Guid.NewGuid().ToString();
        
        _logger.LogCritical(exception, "Critical error reported with ID {ErrorId}. Context: {@Context}", errorId, context);

        // Send immediate notification for critical errors
        await SendErrorNotificationIfConfiguredAsync(exception, context, "CRITICAL", errorId);
    }

    public async Task ReportWarningAsync(string message, Dictionary<string, object>? context = null)
    {
        var warningId = Guid.NewGuid().ToString();
        
        _logger.LogWarning("Warning reported with ID {WarningId}: {Message}. Context: {@Context}", warningId, message, context);

        // Optionally send warning notifications based on configuration
        var sendWarningNotifications = _configuration.GetValue<bool>("ErrorReporting:SendWarningNotifications", false);
        if (sendWarningNotifications)
        {
            await SendWarningNotificationIfConfiguredAsync(message, context, warningId);
        }
    }

    public async Task ReportPerformanceMetricAsync(string metricName, double value, Dictionary<string, object>? tags = null)
    {
        _logger.LogInformation("Performance metric {MetricName}: {Value}. Tags: {@Tags}", metricName, value, tags);

        // In production, send to monitoring services like:
        // - Application Insights
        // - Prometheus
        // - Datadog
        // - Custom metrics collection
    }

    private async Task SendErrorNotificationIfConfiguredAsync(Exception exception, Dictionary<string, object>? context, string severity, string errorId)
    {
        try
        {
            var notificationEmails = _configuration.GetSection("ErrorReporting:NotificationEmails").Get<string[]>();
            if (notificationEmails?.Any() == true)
            {
                var subject = $"[{severity}] Interview App Error - {errorId}";
                var body = BuildErrorNotificationBody(exception, context, severity, errorId);

                foreach (var email in notificationEmails)
                {
                    await _emailService.SendEmailAsync(email, subject, body);
                }
            }
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Failed to send error notification for error {ErrorId}", errorId);
        }
    }

    private async Task SendWarningNotificationIfConfiguredAsync(string message, Dictionary<string, object>? context, string warningId)
    {
        try
        {
            var notificationEmails = _configuration.GetSection("ErrorReporting:WarningNotificationEmails").Get<string[]>();
            if (notificationEmails?.Any() == true)
            {
                var subject = $"[WARNING] Interview App Warning - {warningId}";
                var body = BuildWarningNotificationBody(message, context, warningId);

                foreach (var email in notificationEmails)
                {
                    await _emailService.SendEmailAsync(email, subject, body);
                }
            }
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Failed to send warning notification for warning {WarningId}", warningId);
        }
    }

    private static string BuildErrorNotificationBody(Exception exception, Dictionary<string, object>? context, string severity, string errorId)
    {
        var body = $@"
Error ID: {errorId}
Severity: {severity}
Timestamp: {DateTime.UtcNow:yyyy-MM-dd HH:mm:ss} UTC

Exception Type: {exception.GetType().Name}
Message: {exception.Message}

Stack Trace:
{exception.StackTrace}
";

        if (exception.InnerException != null)
        {
            body += $@"
Inner Exception: {exception.InnerException.GetType().Name}
Inner Message: {exception.InnerException.Message}
";
        }

        if (context?.Any() == true)
        {
            body += "\nContext:\n";
            foreach (var kvp in context)
            {
                body += $"{kvp.Key}: {kvp.Value}\n";
            }
        }

        return body;
    }

    private static string BuildWarningNotificationBody(string message, Dictionary<string, object>? context, string warningId)
    {
        var body = $@"
Warning ID: {warningId}
Timestamp: {DateTime.UtcNow:yyyy-MM-dd HH:mm:ss} UTC

Message: {message}
";

        if (context?.Any() == true)
        {
            body += "\nContext:\n";
            foreach (var kvp in context)
            {
                body += $"{kvp.Key}: {kvp.Value}\n";
            }
        }

        return body;
    }
}