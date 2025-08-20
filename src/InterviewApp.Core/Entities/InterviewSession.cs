namespace InterviewApp.Core.Entities;

public class InterviewSession
{
    public Guid Id { get; set; }
    public Guid InterviewId { get; set; }
    public DateTime StartedAt { get; set; }
    public DateTime? EndedAt { get; set; }
    public string RecordingUrl { get; set; } = string.Empty;
    public string Transcription { get; set; } = string.Empty;
    public string AIGeneratedQuestions { get; set; } = string.Empty; // JSON string
    public string DatabaseQuestionsUsed { get; set; } = string.Empty; // JSON string
    public SessionStatus Status { get; set; }
    
    // Navigation Properties
    public Interview Interview { get; set; } = null!;
    public Feedback? Feedback { get; set; }
}

public enum SessionStatus
{
    Active,
    Completed,
    Failed
}