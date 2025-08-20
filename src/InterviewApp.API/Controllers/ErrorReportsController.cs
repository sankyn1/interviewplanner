using Microsoft.AspNetCore.Mvc;
using InterviewApp.Core.Interfaces;

namespace InterviewApp.API.Controllers;

[ApiController]
[Route("api/[controller]")]
public class ErrorReportsController : ControllerBase
{
    private readonly IErrorReportingService _errorReportingService;
    private readonly ILogger<ErrorReportsController> _logger;

    public ErrorReportsController(
        IErrorReportingService errorReportingService,
        ILogger<ErrorReportsController> logger)
    {
        _errorReportingService = errorReportingService;
        _logger = logger;
    }

    [HttpPost]
    public async Task<IActionResult> ReportError([FromBody] ClientErrorReport errorReport)
    {
        try
        {
            if (errorReport == null)
            {
                return BadRequest("Error report is required");
            }

            // Create exception from client error report
            var clientException = new ClientException(errorReport.Message, errorReport.Stack);

            // Build context from client data
            var context = new Dictionary<string, object>
            {
                ["clientUrl"] = errorReport.Url ?? "unknown",
                ["userAgent"] = errorReport.UserAgent ?? "unknown",
                ["timestamp"] = errorReport.Timestamp ?? DateTime.UtcNow.ToString(),
                ["severity"] = errorReport.Severity ?? "medium",
                ["userId"] = errorReport.UserId ?? "anonymous"
            };

            if (errorReport.Context != null)
            {
                foreach (var kvp in errorReport.Context)
                {
                    context[$"client_{kvp.Key}"] = kvp.Value;
                }
            }

            // Report the error based on severity
            if (errorReport.Severity == "critical")
            {
                await _errorReportingService.ReportCriticalErrorAsync(clientException, context);
            }
            else
            {
                await _errorReportingService.ReportErrorAsync(clientException, context);
            }

            return Ok(new { message = "Error report received successfully" });
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Failed to process client error report");
            return StatusCode(500, "Failed to process error report");
        }
    }
}

public class ClientErrorReport
{
    public string Message { get; set; } = string.Empty;
    public string? Stack { get; set; }
    public string? Url { get; set; }
    public string? UserAgent { get; set; }
    public string? Timestamp { get; set; }
    public string? UserId { get; set; }
    public Dictionary<string, object>? Context { get; set; }
    public string? Severity { get; set; }
}

public class ClientException : Exception
{
    public string? ClientStack { get; }

    public ClientException(string message, string? clientStack = null) : base(message)
    {
        ClientStack = clientStack;
    }

    public override string StackTrace => ClientStack ?? base.StackTrace ?? string.Empty;
}