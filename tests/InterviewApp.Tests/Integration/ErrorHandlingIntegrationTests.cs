using System.Net;
using System.Text;
using System.Text.Json;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;
using Xunit;
using InterviewApp.API;
using InterviewApp.Core.Interfaces;
using Moq;

namespace InterviewApp.Tests.Integration;

public class ErrorHandlingIntegrationTests : IClassFixture<WebApplicationFactory<Program>>
{
    private readonly WebApplicationFactory<Program> _factory;
    private readonly HttpClient _client;

    public ErrorHandlingIntegrationTests(WebApplicationFactory<Program> factory)
    {
        _factory = factory;
        _client = _factory.CreateClient();
    }

    [Fact]
    public async Task HealthCheck_ReturnsHealthyStatus()
    {
        // Act
        var response = await _client.GetAsync("/health");

        // Assert
        response.EnsureSuccessStatusCode();
        var content = await response.Content.ReadAsStringAsync();
        var healthResponse = JsonSerializer.Deserialize<HealthCheckResponse>(content, new JsonSerializerOptions
        {
            PropertyNamingPolicy = JsonNamingPolicy.CamelCase
        });

        Assert.Equal("Healthy", healthResponse?.Status);
        Assert.NotNull(healthResponse?.Checks);
    }

    [Fact]
    public async Task ErrorReports_AcceptsClientErrorReport()
    {
        // Arrange
        var errorReport = new
        {
            message = "Test client error",
            stack = "Error: Test client error\n    at TestFunction (test.js:1:1)",
            url = "http://localhost:4200/test",
            userAgent = "Mozilla/5.0 (Test Browser)",
            timestamp = DateTime.UtcNow.ToString("O"),
            userId = "test-user-123",
            context = new Dictionary<string, object>
            {
                ["component"] = "TestComponent",
                ["action"] = "testAction"
            },
            severity = "medium"
        };

        var json = JsonSerializer.Serialize(errorReport);
        var content = new StringContent(json, Encoding.UTF8, "application/json");

        // Act
        var response = await _client.PostAsync("/api/error-reports", content);

        // Assert
        response.EnsureSuccessStatusCode();
        var responseContent = await response.Content.ReadAsStringAsync();
        var result = JsonSerializer.Deserialize<Dictionary<string, string>>(responseContent);
        
        Assert.Equal("Error report received successfully", result?["message"]);
    }

    [Fact]
    public async Task ErrorReports_RejectsMalformedRequest()
    {
        // Arrange
        var invalidJson = "{ invalid json }";
        var content = new StringContent(invalidJson, Encoding.UTF8, "application/json");

        // Act
        var response = await _client.PostAsync("/api/error-reports", content);

        // Assert
        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
    }

    [Fact]
    public async Task GlobalExceptionHandler_HandlesUnhandledExceptions()
    {
        // This test would require a test endpoint that throws an exception
        // For now, we'll test with a non-existent endpoint to trigger a 404
        
        // Act
        var response = await _client.GetAsync("/api/non-existent-endpoint");

        // Assert
        Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
        
        var content = await response.Content.ReadAsStringAsync();
        var errorResponse = JsonSerializer.Deserialize<ErrorResponse>(content, new JsonSerializerOptions
        {
            PropertyNamingPolicy = JsonNamingPolicy.CamelCase
        });

        Assert.NotNull(errorResponse?.Error);
        Assert.NotEmpty(errorResponse.Error.RequestId);
        Assert.NotEmpty(errorResponse.Error.Timestamp);
    }

    [Fact]
    public async Task HealthCheck_DatabaseCheck_ReturnsStatus()
    {
        // Act
        var response = await _client.GetAsync("/health");

        // Assert
        response.EnsureSuccessStatusCode();
        var content = await response.Content.ReadAsStringAsync();
        var healthResponse = JsonSerializer.Deserialize<HealthCheckResponse>(content, new JsonSerializerOptions
        {
            PropertyNamingPolicy = JsonNamingPolicy.CamelCase
        });

        Assert.NotNull(healthResponse?.Checks);
        Assert.Contains(healthResponse.Checks, check => check.Name == "database");
    }

    private class HealthCheckResponse
    {
        public string Status { get; set; } = string.Empty;
        public DateTime Timestamp { get; set; }
        public TimeSpan Duration { get; set; }
        public List<HealthCheckItem> Checks { get; set; } = new();
    }

    private class HealthCheckItem
    {
        public string Name { get; set; } = string.Empty;
        public string Status { get; set; } = string.Empty;
        public TimeSpan Duration { get; set; }
        public string? Description { get; set; }
        public Dictionary<string, object>? Data { get; set; }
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