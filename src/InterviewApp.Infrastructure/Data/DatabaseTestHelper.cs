using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;
using Microsoft.AspNetCore.Identity;
using InterviewApp.Core.Entities;

namespace InterviewApp.Infrastructure.Data;

/// <summary>
/// Helper class for testing database operations
/// </summary>
public static class DatabaseTestHelper
{
    /// <summary>
    /// Test database connection and basic operations
    /// </summary>
    public static async Task<bool> TestDatabaseConnectionAsync(IServiceProvider serviceProvider)
    {
        try
        {
            using var scope = serviceProvider.CreateScope();
            var context = scope.ServiceProvider.GetRequiredService<ApplicationDbContext>();
            var logger = scope.ServiceProvider.GetRequiredService<ILogger<ApplicationDbContext>>();

            // Test database connection
            var canConnect = await context.Database.CanConnectAsync();
            if (!canConnect)
            {
                logger.LogError("Cannot connect to database");
                return false;
            }

            // Test basic query
            var userCount = await context.Users.CountAsync();
            var questionCount = await context.Questions.CountAsync();
            var interviewCount = await context.Interviews.CountAsync();

            logger.LogInformation("Database connection test successful. Users: {UserCount}, Questions: {QuestionCount}, Interviews: {InterviewCount}", 
                userCount, questionCount, interviewCount);

            return true;
        }
        catch (Exception ex)
        {
            var logger = serviceProvider.GetService<ILogger<ApplicationDbContext>>();
            logger?.LogError(ex, "Database connection test failed");
            return false;
        }
    }

    /// <summary>
    /// Verify that all required entities can be queried
    /// </summary>
    public static async Task<bool> VerifyEntityConfigurationAsync(IServiceProvider serviceProvider)
    {
        try
        {
            using var scope = serviceProvider.CreateScope();
            var context = scope.ServiceProvider.GetRequiredService<ApplicationDbContext>();

            // Test all entity sets
            await context.Users.Take(1).ToListAsync();
            await context.Interviews.Take(1).ToListAsync();
            await context.Questions.Take(1).ToListAsync();
            await context.InterviewSessions.Take(1).ToListAsync();
            await context.Feedbacks.Take(1).ToListAsync();
            await context.AIConfigurations.Take(1).ToListAsync();
            await context.AIUsageLogs.Take(1).ToListAsync();

            return true;
        }
        catch (Exception ex)
        {
            var logger = serviceProvider.GetService<ILogger<ApplicationDbContext>>();
            logger?.LogError(ex, "Entity configuration verification failed");
            return false;
        }
    }
}