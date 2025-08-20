namespace InterviewApp.Core.Entities;

public class AIConfiguration
{
    public Guid Id { get; set; }
    public string ProviderName { get; set; } = string.Empty;
    public string EncryptedApiKey { get; set; } = string.Empty;
    public string Configuration { get; set; } = string.Empty; // JSON string
    public bool IsActive { get; set; } = true;
    public int DailyLimit { get; set; }
    public Guid CreatedBy { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

    // Navigation Properties
    public User Creator { get; set; } = null!;
}