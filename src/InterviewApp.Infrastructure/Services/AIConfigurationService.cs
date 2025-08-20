using InterviewApp.Core.DTOs;
using InterviewApp.Core.Entities;
using InterviewApp.Core.Interfaces;
using InterviewApp.Infrastructure.Data;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;

namespace InterviewApp.Infrastructure.Services;

public class AIConfigurationService : IAIConfigurationService
{
    private readonly ApplicationDbContext _context;
    private readonly string _encryptionKey;

    public AIConfigurationService(ApplicationDbContext context, IConfiguration configuration)
    {
        _context = context;
        _encryptionKey = configuration["Encryption:Key"] ?? "DefaultEncryptionKey123456789012"; // Should be 32 chars for AES-256
    }

    public async Task<AIConfigurationDto> SaveConfigurationAsync(AIConfigurationDto configuration)
    {
        var existingConfig = await _context.AIConfigurations
            .FirstOrDefaultAsync(c => c.ProviderName == configuration.ProviderName);

        if (existingConfig != null)
        {
            // Update existing configuration
            existingConfig.EncryptedApiKey = EncryptApiKey(configuration.ApiKey);
            existingConfig.Configuration = JsonSerializer.Serialize(configuration.Configuration);
            existingConfig.IsActive = configuration.IsActive;
            existingConfig.DailyLimit = configuration.DailyLimit;
            
            _context.AIConfigurations.Update(existingConfig);
        }
        else
        {
            // Create new configuration
            var newConfig = new AIConfiguration
            {
                Id = Guid.NewGuid(),
                ProviderName = configuration.ProviderName,
                EncryptedApiKey = EncryptApiKey(configuration.ApiKey),
                Configuration = JsonSerializer.Serialize(configuration.Configuration),
                IsActive = configuration.IsActive,
                DailyLimit = configuration.DailyLimit,
                CreatedBy = configuration.CreatedBy,
                CreatedAt = DateTime.UtcNow
            };

            _context.AIConfigurations.Add(newConfig);
            existingConfig = newConfig;
        }

        await _context.SaveChangesAsync();

        return MapToDto(existingConfig);
    }

    public async Task<AIConfigurationDto?> GetConfigurationAsync(string providerName)
    {
        var config = await _context.AIConfigurations
            .FirstOrDefaultAsync(c => c.ProviderName == providerName);

        return config != null ? MapToDto(config) : null;
    }

    public async Task<List<AIConfigurationDto>> GetActiveConfigurationsAsync()
    {
        var configs = await _context.AIConfigurations
            .Where(c => c.IsActive)
            .ToListAsync();

        return configs.Select(MapToDto).ToList();
    }

    public async Task<bool> DeleteConfigurationAsync(Guid configurationId)
    {
        var config = await _context.AIConfigurations.FindAsync(configurationId);
        if (config == null) return false;

        _context.AIConfigurations.Remove(config);
        await _context.SaveChangesAsync();
        return true;
    }

    public async Task<bool> ToggleConfigurationAsync(Guid configurationId, bool isActive)
    {
        var config = await _context.AIConfigurations.FindAsync(configurationId);
        if (config == null) return false;

        config.IsActive = isActive;
        await _context.SaveChangesAsync();
        return true;
    }

    public async Task LogUsageAsync(Guid userId, string provider, string operationType, int tokensUsed, decimal cost)
    {
        var usageLog = new AIUsageLog
        {
            Id = Guid.NewGuid(),
            UserId = userId,
            AIProvider = provider,
            OperationType = operationType,
            TokensUsed = tokensUsed,
            Cost = cost,
            CreatedAt = DateTime.UtcNow
        };

        _context.AIUsageLogs.Add(usageLog);
        await _context.SaveChangesAsync();
    }

    public async Task<List<AIUsageLogDto>> GetUsageLogsAsync(Guid userId, DateTime? startDate = null, DateTime? endDate = null)
    {
        var query = _context.AIUsageLogs.Where(l => l.UserId == userId);

        if (startDate.HasValue)
            query = query.Where(l => l.CreatedAt >= startDate.Value);

        if (endDate.HasValue)
            query = query.Where(l => l.CreatedAt <= endDate.Value);

        var logs = await query.OrderByDescending(l => l.CreatedAt).ToListAsync();

        return logs.Select(l => new AIUsageLogDto
        {
            Id = l.Id,
            UserId = l.UserId,
            AIProvider = l.AIProvider,
            OperationType = l.OperationType,
            TokensUsed = l.TokensUsed,
            Cost = l.Cost,
            CreatedAt = l.CreatedAt
        }).ToList();
    }

    public async Task<bool> CheckDailyLimitAsync(Guid userId, string provider)
    {
        var config = await GetConfigurationAsync(provider);
        if (config == null || config.DailyLimit <= 0) return true; // No limit set

        var today = DateTime.UtcNow.Date;
        var todayUsage = await _context.AIUsageLogs
            .Where(l => l.UserId == userId && l.AIProvider == provider && l.CreatedAt.Date == today)
            .SumAsync(l => l.TokensUsed);

        return todayUsage < config.DailyLimit;
    }

    public async Task<AIUsageStats> GetUsageStatsAsync(Guid? userId = null, string? provider = null, DateTime? startDate = null, DateTime? endDate = null)
    {
        var query = _context.AIUsageLogs.AsQueryable();

        if (userId.HasValue)
            query = query.Where(l => l.UserId == userId.Value);

        if (!string.IsNullOrEmpty(provider))
            query = query.Where(l => l.AIProvider == provider);

        if (startDate.HasValue)
            query = query.Where(l => l.CreatedAt >= startDate.Value);

        if (endDate.HasValue)
            query = query.Where(l => l.CreatedAt <= endDate.Value);

        var logs = await query.ToListAsync();

        var stats = new AIUsageStats
        {
            Provider = provider ?? "All",
            TotalRequests = logs.Count,
            TotalTokens = logs.Sum(l => l.TokensUsed),
            TotalCost = logs.Sum(l => l.Cost),
            PeriodStart = startDate ?? (logs.Any() ? logs.Min(l => l.CreatedAt) : DateTime.UtcNow),
            PeriodEnd = endDate ?? (logs.Any() ? logs.Max(l => l.CreatedAt) : DateTime.UtcNow),
            OperationCounts = logs.GroupBy(l => l.OperationType)
                .ToDictionary(g => g.Key, g => g.Count())
        };

        return stats;
    }

    private string EncryptApiKey(string apiKey)
    {
        if (string.IsNullOrEmpty(apiKey)) return string.Empty;

        using var aes = Aes.Create();
        aes.Key = Encoding.UTF8.GetBytes(_encryptionKey.PadRight(32).Substring(0, 32));
        aes.IV = new byte[16]; // Use zero IV for simplicity (in production, use random IV)

        using var encryptor = aes.CreateEncryptor();
        var plainTextBytes = Encoding.UTF8.GetBytes(apiKey);
        var encryptedBytes = encryptor.TransformFinalBlock(plainTextBytes, 0, plainTextBytes.Length);
        
        return Convert.ToBase64String(encryptedBytes);
    }

    private string DecryptApiKey(string encryptedApiKey)
    {
        if (string.IsNullOrEmpty(encryptedApiKey)) return string.Empty;

        try
        {
            using var aes = Aes.Create();
            aes.Key = Encoding.UTF8.GetBytes(_encryptionKey.PadRight(32).Substring(0, 32));
            aes.IV = new byte[16]; // Use zero IV for simplicity

            using var decryptor = aes.CreateDecryptor();
            var encryptedBytes = Convert.FromBase64String(encryptedApiKey);
            var decryptedBytes = decryptor.TransformFinalBlock(encryptedBytes, 0, encryptedBytes.Length);
            
            return Encoding.UTF8.GetString(decryptedBytes);
        }
        catch
        {
            return string.Empty;
        }
    }

    private AIConfigurationDto MapToDto(AIConfiguration config)
    {
        var configDict = new Dictionary<string, object>();
        if (!string.IsNullOrEmpty(config.Configuration))
        {
            try
            {
                configDict = JsonSerializer.Deserialize<Dictionary<string, object>>(config.Configuration) ?? new();
            }
            catch
            {
                // Handle deserialization errors gracefully
            }
        }

        return new AIConfigurationDto
        {
            Id = config.Id,
            ProviderName = config.ProviderName,
            ApiKey = DecryptApiKey(config.EncryptedApiKey),
            Configuration = configDict,
            IsActive = config.IsActive,
            DailyLimit = config.DailyLimit,
            CreatedBy = config.CreatedBy,
            CreatedAt = config.CreatedAt
        };
    }
}