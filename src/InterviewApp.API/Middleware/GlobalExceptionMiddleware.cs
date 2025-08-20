using System.Net;
using System.Text.Json;
using InterviewApp.Core.Exceptions;

namespace InterviewApp.API.Middleware;

public class GlobalExceptionMiddleware
{
    private readonly RequestDelegate _next;
    private readonly ILogger<GlobalExceptionMiddleware> _logger;
    private readonly IWebHostEnvironment _environment;

    public GlobalExceptionMiddleware(RequestDelegate next, ILogger<GlobalExceptionMiddleware> logger, IWebHostEnvironment environment)
    {
        _next = next;
        _logger = logger;
        _environment = environment;
    }

    public async Task InvokeAsync(HttpContext context)
    {
        try
        {
            await _next(context);
        }
        catch (Exception ex)
        {
            await HandleExceptionAsync(context, ex);
        }
    }

    private async Task HandleExceptionAsync(HttpContext context, Exception exception)
    {
        // Log the exception with context
        var logContext = new Dictionary<string, object>
        {
            ["RequestId"] = context.TraceIdentifier,
            ["RequestPath"] = context.Request.Path,
            ["RequestMethod"] = context.Request.Method,
            ["UserAgent"] = context.Request.Headers.UserAgent.ToString(),
            ["RemoteIpAddress"] = context.Connection.RemoteIpAddress?.ToString(),
            ["UserId"] = context.User?.Identity?.Name ?? "Anonymous"
        };

        _logger.LogError(exception, "Unhandled exception occurred. Context: {@LogContext}", logContext);

        context.Response.ContentType = "application/json";
        
        var response = new ErrorResponse
        {
            Error = new ErrorDetails
            {
                Code = "INTERNAL_SERVER_ERROR",
                Message = "An internal server error occurred",
                Timestamp = DateTime.UtcNow.ToString("yyyy-MM-ddTHH:mm:ss.fffZ"),
                RequestId = context.TraceIdentifier
            }
        };

        // Map specific exceptions to appropriate HTTP status codes and messages
        switch (exception)
        {
            case ValidationException validationEx:
                context.Response.StatusCode = (int)HttpStatusCode.BadRequest;
                response.Error.Code = "VALIDATION_ERROR";
                response.Error.Message = validationEx.Message;
                response.Error.Details = validationEx.Errors?.ToDictionary(e => e.PropertyName, e => (object)e.ErrorMessage);
                break;

            case BusinessLogicException businessEx:
                context.Response.StatusCode = (int)HttpStatusCode.BadRequest;
                response.Error.Code = businessEx.ErrorCode;
                response.Error.Message = businessEx.Message;
                response.Error.Details = businessEx.Details;
                break;

            case UnauthorizedAccessException:
                context.Response.StatusCode = (int)HttpStatusCode.Unauthorized;
                response.Error.Code = "UNAUTHORIZED";
                response.Error.Message = "Access denied";
                break;

            case ForbiddenException forbiddenEx:
                context.Response.StatusCode = (int)HttpStatusCode.Forbidden;
                response.Error.Code = "FORBIDDEN";
                response.Error.Message = forbiddenEx.Message;
                break;

            case NotFoundException notFoundEx:
                context.Response.StatusCode = (int)HttpStatusCode.NotFound;
                response.Error.Code = "NOT_FOUND";
                response.Error.Message = notFoundEx.Message;
                break;

            case ConflictException conflictEx:
                context.Response.StatusCode = (int)HttpStatusCode.Conflict;
                response.Error.Code = "CONFLICT";
                response.Error.Message = conflictEx.Message;
                break;

            case ExternalServiceException externalEx:
                context.Response.StatusCode = (int)HttpStatusCode.BadGateway;
                response.Error.Code = "EXTERNAL_SERVICE_ERROR";
                response.Error.Message = "External service is currently unavailable";
                response.Error.Details = _environment.EnvironmentName == "Development" ? 
                    new Dictionary<string, object> { ["service"] = externalEx.ServiceName, ["originalError"] = externalEx.Message } : 
                    null;
                break;

            case RateLimitException rateLimitEx:
                context.Response.StatusCode = (int)HttpStatusCode.TooManyRequests;
                response.Error.Code = "RATE_LIMIT_EXCEEDED";
                response.Error.Message = rateLimitEx.Message;
                response.Error.Details = new Dictionary<string, object>
                {
                    ["retryAfter"] = rateLimitEx.RetryAfter?.ToString("yyyy-MM-ddTHH:mm:ss.fffZ")
                };
                break;

            case ArgumentException argEx:
                context.Response.StatusCode = (int)HttpStatusCode.BadRequest;
                response.Error.Code = "BAD_REQUEST";
                response.Error.Message = argEx.Message;
                break;

            case TimeoutException:
                context.Response.StatusCode = (int)HttpStatusCode.RequestTimeout;
                response.Error.Code = "REQUEST_TIMEOUT";
                response.Error.Message = "The request timed out";
                break;

            case TaskCanceledException:
                context.Response.StatusCode = (int)HttpStatusCode.RequestTimeout;
                response.Error.Code = "REQUEST_CANCELLED";
                response.Error.Message = "The request was cancelled";
                break;

            default:
                context.Response.StatusCode = (int)HttpStatusCode.InternalServerError;
                response.Error.Code = "INTERNAL_SERVER_ERROR";
                response.Error.Message = _environment.EnvironmentName == "Development" ? exception.Message : "An internal server error occurred";
                
                if (_environment.EnvironmentName == "Development")
                {
                    response.Error.Details = new Dictionary<string, object>
                    {
                        ["stackTrace"] = exception.StackTrace ?? string.Empty,
                        ["innerException"] = exception.InnerException?.Message ?? string.Empty
                    };
                }
                break;
        }

        var jsonResponse = JsonSerializer.Serialize(response, new JsonSerializerOptions
        {
            PropertyNamingPolicy = JsonNamingPolicy.CamelCase,
            WriteIndented = _environment.EnvironmentName == "Development"
        });

        await context.Response.WriteAsync(jsonResponse);
    }
}

public class ErrorResponse
{
    public ErrorDetails Error { get; set; } = new();
}

public class ErrorDetails
{
    public string Code { get; set; } = string.Empty;
    public string Message { get; set; } = string.Empty;
    public string Timestamp { get; set; } = string.Empty;
    public string RequestId { get; set; } = string.Empty;
    public Dictionary<string, object>? Details { get; set; }
}