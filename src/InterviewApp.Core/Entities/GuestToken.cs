namespace InterviewApp.Core.Entities;

public class GuestToken
{
    public Guid Id { get; set; }
    public string Token { get; set; } = string.Empty;
    public Guid InterviewId { get; set; }
    public string CandidateName { get; set; } = string.Empty;
    public string CandidateEmail { get; set; } = string.Empty;
    public DateTime ExpiresAt { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public bool IsUsed { get; set; } = false;
    public DateTime? UsedAt { get; set; }

    // Navigation Properties
    public Interview Interview { get; set; } = null!;
}