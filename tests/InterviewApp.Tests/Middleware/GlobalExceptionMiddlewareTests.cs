using System.Net;
using System.Text.Json;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Http;
using Microsoft.Extensions.Logging;
using Moq;
using Xunit;
using InterviewApp.API.Middleware;
using InterviewApp.Core.Exceptions;

namespace InterviewApp.Tests.Middleware;

public class GlobalExceptionMiddlewareTests
{
    private readonly Mock<ILogger<GlobalExceptionMiddleware>> _loggerMock;
    private readonly Mock<IWebHostEnvironment> _environmentMock;
    private readonly GlobalExceptionMiddleware _middleware;

    public GlobalExceptionMiddlewareTests()
    {
        _loggerMock = new Mock<ILogger<GlobalExceptionMiddleware>>();
        _environmentMock = new Mock<IWebHostEnvironment>();
        _middleware = new GlobalExceptionMiddleware(
            next: (context) => throw new Exception("Test exception"),
            _loggerMock.Object,
            _environmentMock.Object
        );
    }

    [Fact]
    public async Task InvokeAsync_WithValidationException_ReturnsValidationError()
    {
        // Arrange
        var context = CreateHttpContext();
        var validationErrors = new List<ValidationError>
        {
            new() { PropertyName = "Email", ErrorMessage = "Email is required" }
        };
        var validationException = new ValidationException("Validation failed", validationErrors);
        
        var middleware = new GlobalExceptionMiddleware(
            next: (context) => throw validationException,
            _loggerMock.Object,
            _environmentMock.Object
        );

        // Act
        await middleware.InvokeAsync(context);

        // Assert
        Assert.Equal((int)HttpStatusCode.BadRequest, context.Response.StatusCode);
        Assert.Equal("application/json", context.Response.ContentType);
        
        var responseBody = await GetResponseBodyAsync(context);
        var errorResponse = JsonSerializer.Deserialize<ErrorResponse>(responseBody, new JsonSerializerOptions
        {
            PropertyNamingPolicy = JsonNamingPolicy.CamelCase
        });
        
        Assert.Equal("VALIDATION_ERROR", errorResponse?.Error.Code);
        Assert.Equal("Validation failed", errorResponse?.Error.Message);
        Assert.NotNull(errorResponse?.Error.Details);
    }

    [Fact]
    public async Task InvokeAsync_WithBusinessLogicException_ReturnsBusinessLogicError()
    {
        // Arrange
        var context = CreateHttpContext();
        var businessException = new BusinessLogicException("INVALID_OPERATION", "Operation not allowed");
        
        var middleware = new GlobalExceptionMiddleware(
            next: (context) => throw businessException,
            _loggerMock.Object,
            _environmentMock.Object
        );

        // Act
        await middleware.InvokeAsync(context);

        // Assert
        Assert.Equal((int)HttpStatusCode.BadRequest, context.Response.StatusCode);
        
        var responseBody = await GetResponseBodyAsync(context);
        var errorResponse = JsonSerializer.Deserialize<ErrorResponse>(responseBody, new JsonSerializerOptions
        {
            PropertyNamingPolicy = JsonNamingPolicy.CamelCase
        });
        
        Assert.Equal("INVALID_OPERATION", errorResponse?.Error.Code);
        Assert.Equal("Operation not allowed", errorResponse?.Error.Message);
    }

    [Fact]
    public async Task InvokeAsync_WithNotFoundException_ReturnsNotFoundError()
    {
        // Arrange
        var context = CreateHttpContext();
        var notFoundException = new NotFoundException("User", "123");
        
        var middleware = new GlobalExceptionMiddleware(
            next: (context) => throw notFoundException,
            _loggerMock.Object,
            _environmentMock.Object
        );

        // Act
        await middleware.InvokeAsync(context);

        // Assert
        Assert.Equal((int)HttpStatusCode.NotFound, context.Response.StatusCode);
        
        var responseBody = await GetResponseBodyAsync(context);
        var errorResponse = JsonSerializer.Deserialize<ErrorResponse>(responseBody, new JsonSerializerOptions
        {
            PropertyNamingPolicy = JsonNamingPolicy.CamelCase
        });
        
        Assert.Equal("NOT_FOUND", errorResponse?.Error.Code);
        Assert.Contains("User with ID '123' was not found", errorResponse?.Error.Message);
    }

    [Fact]
    public async Task InvokeAsync_WithRateLimitException_ReturnsRateLimitError()
    {
        // Arrange
        var context = CreateHttpContext();
        var retryAfter = DateTime.UtcNow.AddMinutes(5);
        var rateLimitException = new RateLimitException("Rate limit exceeded", retryAfter);
        
        var middleware = new GlobalExceptionMiddleware(
            next: (context) => throw rateLimitException,
            _loggerMock.Object,
            _environmentMock.Object
        );

        // Act
        await middleware.InvokeAsync(context);

        // Assert
        Assert.Equal((int)HttpStatusCode.TooManyRequests, context.Response.StatusCode);
        
        var responseBody = await GetResponseBodyAsync(context);
        var errorResponse = JsonSerializer.Deserialize<ErrorResponse>(responseBody, new JsonSerializerOptions
        {
            PropertyNamingPolicy = JsonNamingPolicy.CamelCase
        });
        
        Assert.Equal("RATE_LIMIT_EXCEEDED", errorResponse?.Error.Code);
        Assert.NotNull(errorResponse?.Error.Details);
    }

    [Fact]
    public async Task InvokeAsync_WithGenericException_InDevelopment_ReturnsDetailedError()
    {
        // Arrange
        var context = CreateHttpContext();
        _environmentMock.Setup(x => x.EnvironmentName).Returns("Development");
        
        var genericException = new Exception("Generic error");
        var middleware = new GlobalExceptionMiddleware(
            next: (context) => throw genericException,
            _loggerMock.Object,
            _environmentMock.Object
        );

        // Act
        await middleware.InvokeAsync(context);

        // Assert
        Assert.Equal((int)HttpStatusCode.InternalServerError, context.Response.StatusCode);
        
        var responseBody = await GetResponseBodyAsync(context);
        var errorResponse = JsonSerializer.Deserialize<ErrorResponse>(responseBody, new JsonSerializerOptions
        {
            PropertyNamingPolicy = JsonNamingPolicy.CamelCase
        });
        
        Assert.Equal("INTERNAL_SERVER_ERROR", errorResponse?.Error.Code);
        Assert.Equal("Generic error", errorResponse?.Error.Message);
        Assert.NotNull(errorResponse?.Error.Details);
    }

    [Fact]
    public async Task InvokeAsync_WithGenericException_InProduction_ReturnsGenericError()
    {
        // Arrange
        var context = CreateHttpContext();
        _environmentMock.Setup(x => x.EnvironmentName).Returns("Production");
        
        var genericException = new Exception("Sensitive error details");
        var middleware = new GlobalExceptionMiddleware(
            next: (context) => throw genericException,
            _loggerMock.Object,
            _environmentMock.Object
        );

        // Act
        await middleware.InvokeAsync(context);

        // Assert
        Assert.Equal((int)HttpStatusCode.InternalServerError, context.Response.StatusCode);
        
        var responseBody = await GetResponseBodyAsync(context);
        var errorResponse = JsonSerializer.Deserialize<ErrorResponse>(responseBody, new JsonSerializerOptions
        {
            PropertyNamingPolicy = JsonNamingPolicy.CamelCase
        });
        
        Assert.Equal("INTERNAL_SERVER_ERROR", errorResponse?.Error.Code);
        Assert.Equal("An internal server error occurred", errorResponse?.Error.Message);
    }

    [Fact]
    public async Task InvokeAsync_LogsErrorWithContext()
    {
        // Arrange
        var context = CreateHttpContext();
        context.Request.Path = "/api/test";
        context.Request.Method = "POST";
        context.TraceIdentifier = "test-trace-id";

        // Act
        await _middleware.InvokeAsync(context);

        // Assert
        _loggerMock.Verify(
            x => x.Log(
                LogLevel.Error,
                It.IsAny<EventId>(),
                It.Is<It.IsAnyType>((v, t) => v.ToString()!.Contains("Unhandled exception occurred")),
                It.IsAny<Exception>(),
                It.IsAny<Func<It.IsAnyType, Exception?, string>>()),
            Times.Once);
    }

    private static DefaultHttpContext CreateHttpContext()
    {
        var context = new DefaultHttpContext();
        context.Response.Body = new MemoryStream();
        return context;
    }

    private static async Task<string> GetResponseBodyAsync(HttpContext context)
    {
        context.Response.Body.Seek(0, SeekOrigin.Begin);
        using var reader = new StreamReader(context.Response.Body);
        return await reader.ReadToEndAsync();
    }

    private class ErrorResponse
    {
        public ErrorDetails Error { get; set; } = new();
    }

    private class ErrorDetails
    {
        public string Code { get; set; } = string.Empty;
        public string Message { get; set; } = string.Empty;
        public string Timestamp { get; set; } = string.Empty;
        public string RequestId { get; set; } = string.Empty;
        public Dictionary<string, object>? Details { get; set; }
    }
}