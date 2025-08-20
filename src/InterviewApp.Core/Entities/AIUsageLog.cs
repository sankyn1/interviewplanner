namespace InterviewApp.Core.Entities;

public class AIUsageLog
{
    public Guid Id { get; set; }
    public Guid UserId { get; set; }
    public string AIProvider { get; set; } = string.Empty;
    public string OperationType { get; set; } = string.Empty;
    public int TokensUsed { get; set; }
    public decimal Cost { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

    // Navigation Properties
    public User User { get; set; } = null!;
}