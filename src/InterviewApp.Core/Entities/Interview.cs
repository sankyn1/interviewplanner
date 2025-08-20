namespace InterviewApp.Core.Entities;

public class Interview
{
    public Guid Id { get; set; }
    public Guid HRId { get; set; }
    public Guid InterviewerId { get; set; }
    public string CandidateName { get; set; } = string.Empty;
    public string CandidateEmail { get; set; } = string.Empty;
    public string CandidateResume { get; set; } = string.Empty;
    public List<string> RequiredTechnologies { get; set; } = new();
    public ExperienceLevel ExperienceLevel { get; set; }
    public DateTime ScheduledAt { get; set; }
    public InterviewStatus Status { get; set; }
    public string MeetingLink { get; set; } = string.Empty;
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    
    // Navigation Properties
    public User HR { get; set; } = null!;
    public User Interviewer { get; set; } = null!;
    public InterviewSession? Session { get; set; }
}

public enum ExperienceLevel
{
    Junior,
    Mid,
    Senior
}

public enum InterviewStatus
{
    Scheduled,
    InProgress,
    Completed,
    Cancelled
}