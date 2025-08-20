using Microsoft.AspNetCore.Identity;

namespace InterviewApp.Core.Entities;

public class User : IdentityUser<Guid>
{
    public string FirstName { get; set; } = string.Empty;
    public string LastName { get; set; } = string.Empty;
    public UserRole Role { get; set; }
    public bool IsActive { get; set; } = true;
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;

    // Navigation Properties
    public ICollection<Interview> HRInterviews { get; set; } = new List<Interview>();
    public ICollection<Interview> InterviewerInterviews { get; set; } = new List<Interview>();
    public ICollection<AIConfiguration> AIConfigurations { get; set; } = new List<AIConfiguration>();
    public ICollection<Question> CreatedQuestions { get; set; } = new List<Question>();
    public ICollection<Feedback> InterviewerFeedbacks { get; set; } = new List<Feedback>();
    public ICollection<AIUsageLog> AIUsageLogs { get; set; } = new List<AIUsageLog>();
}

public enum UserRole
{
    SuperAdmin,
    HR,
    Interviewer
}