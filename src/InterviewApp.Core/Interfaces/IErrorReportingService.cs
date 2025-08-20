namespace InterviewApp.Core.Interfaces;

public interface IErrorReportingService
{
    /// <summary>
    /// Report an error with context information
    /// </summary>
    Task ReportErrorAsync(Exception exception, Dictionary<string, object>? context = null);

    /// <summary>
    /// Report a critical error that requires immediate attention
    /// </summary>
    Task ReportCriticalErrorAsync(Exception exception, Dictionary<string, object>? context = null);

    /// <summary>
    /// Report a warning that doesn't require immediate attention but should be monitored
    /// </summary>
    Task ReportWarningAsync(string message, Dictionary<string, object>? context = null);

    /// <summary>
    /// Report performance metrics
    /// </summary>
    Task ReportPerformanceMetricAsync(string metricName, double value, Dictionary<string, object>? tags = null);
}