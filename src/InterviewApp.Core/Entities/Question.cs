namespace InterviewApp.Core.Entities;

public class Question
{
    public Guid Id { get; set; }
    public string Technology { get; set; } = string.Empty;
    public DifficultyLevel Difficulty { get; set; }
    public string QuestionText { get; set; } = string.Empty;
    public string Answer { get; set; } = string.Empty;
    public QuestionType Type { get; set; }
    public QuestionSource Source { get; set; }
    public string Metadata { get; set; } = string.Empty; // JSON string
    public Guid CreatedBy { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

    // Navigation Properties
    public User Creator { get; set; } = null!;
}

public enum DifficultyLevel
{
    Easy,
    Medium,
    Hard
}

public enum QuestionType
{
    Technical,
    Behavioral,
    Coding
}

public enum QuestionSource
{
    Database,
    AIGenerated
}