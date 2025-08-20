using Microsoft.Extensions.Diagnostics.HealthChecks;
using Microsoft.Extensions.Logging;
using Microsoft.EntityFrameworkCore;
using Moq;
using Xunit;
using InterviewApp.API.HealthChecks;
using InterviewApp.Infrastructure.Data;

namespace InterviewApp.Tests.HealthChecks;

public class DatabaseHealthCheckTests
{
    private readonly Mock<ILogger<DatabaseHealthCheck>> _loggerMock;
    private readonly DbContextOptions<ApplicationDbContext> _dbContextOptions;

    public DatabaseHealthCheckTests()
    {
        _loggerMock = new Mock<ILogger<DatabaseHealthCheck>>();
        _dbContextOptions = new DbContextOptionsBuilder<ApplicationDbContext>()
            .UseInMemoryDatabase(databaseName: Guid.NewGuid().ToString())
            .Options;
    }

    [Fact]
    public async Task CheckHealthAsync_WithHealthyDatabase_ReturnsHealthy()
    {
        // Arrange
        using var context = new ApplicationDbContext(_dbContextOptions);
        var healthCheck = new DatabaseHealthCheck(context, _loggerMock.Object);
        var healthCheckContext = new HealthCheckContext();

        // Act
        var result = await healthCheck.CheckHealthAsync(healthCheckContext);

        // Assert
        Assert.Equal(HealthStatus.Healthy, result.Status);
        Assert.Equal("Database is accessible", result.Description);
        Assert.NotNull(result.Data);
        Assert.True(result.Data.ContainsKey("userCount"));
    }

    [Fact]
    public async Task CheckHealthAsync_WithDatabaseError_ReturnsUnhealthy()
    {
        // Arrange
        var mockContext = new Mock<ApplicationDbContext>(_dbContextOptions);
        mockContext.Setup(x => x.Database.CanConnectAsync(It.IsAny<CancellationToken>()))
                   .ThrowsAsync(new InvalidOperationException("Database connection failed"));

        var healthCheck = new DatabaseHealthCheck(mockContext.Object, _loggerMock.Object);
        var healthCheckContext = new HealthCheckContext();

        // Act
        var result = await healthCheck.CheckHealthAsync(healthCheckContext);

        // Assert
        Assert.Equal(HealthStatus.Unhealthy, result.Status);
        Assert.Equal("Database is not accessible", result.Description);
        Assert.NotNull(result.Exception);
    }

    [Fact]
    public async Task CheckHealthAsync_LogsErrorOnFailure()
    {
        // Arrange
        var mockContext = new Mock<ApplicationDbContext>(_dbContextOptions);
        var exception = new InvalidOperationException("Database connection failed");
        mockContext.Setup(x => x.Database.CanConnectAsync(It.IsAny<CancellationToken>()))
                   .ThrowsAsync(exception);

        var healthCheck = new DatabaseHealthCheck(mockContext.Object, _loggerMock.Object);
        var healthCheckContext = new HealthCheckContext();

        // Act
        await healthCheck.CheckHealthAsync(healthCheckContext);

        // Assert
        _loggerMock.Verify(
            x => x.Log(
                LogLevel.Error,
                It.IsAny<EventId>(),
                It.Is<It.IsAnyType>((v, t) => v.ToString()!.Contains("Database health check failed")),
                exception,
                It.IsAny<Func<It.IsAnyType, Exception?, string>>()),
            Times.Once);
    }
}