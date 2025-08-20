using InterviewApp.Core.Entities;

namespace InterviewApp.Core.DTOs;

public class QuestionGenerationRequest
{
    public List<string> Technologies { get; set; } = new();
    public ExperienceLevel ExperienceLevel { get; set; }
    public string CandidateResume { get; set; } = string.Empty;
    public string JobContext { get; set; } = string.Empty;
    public string AIProvider { get; set; } = string.Empty;
    public DifficultyLevel Difficulty { get; set; }
    public int MaxQuestions { get; set; } = 5;
    public string Language { get; set; } = "English";
}

public class InterviewContext
{
    public Guid InterviewId { get; set; }
    public string CandidateResponse { get; set; } = string.Empty;
    public string CurrentQuestion { get; set; } = string.Empty;
    public List<string> Technologies { get; set; } = new();
    public ExperienceLevel ExperienceLevel { get; set; }
    public string ConversationHistory { get; set; } = string.Empty;
}

public class InterviewAssessmentContext
{
    public Guid InterviewId { get; set; }
    public List<string> Technologies { get; set; } = new();
    public ExperienceLevel ExperienceLevel { get; set; }
    public string JobDescription { get; set; } = string.Empty;
    public List<QuestionDetailsDto> QuestionsAsked { get; set; } = new();
}

public class GeneratedQuestion
{
    public string QuestionText { get; set; } = string.Empty;
    public string Technology { get; set; } = string.Empty;
    public DifficultyLevel Difficulty { get; set; }
    public QuestionType Type { get; set; }
    public string SampleAnswer { get; set; } = string.Empty;
    public List<string> Keywords { get; set; } = new();
    public string Context { get; set; } = string.Empty;
}



public class AIConfigurationDto
{
    public Guid Id { get; set; }
    public string ProviderName { get; set; } = string.Empty;
    public string ApiKey { get; set; } = string.Empty; // Will be encrypted before storage
    public Dictionary<string, object> Configuration { get; set; } = new();
    public bool IsActive { get; set; } = true;
    public int DailyLimit { get; set; }
    public Guid CreatedBy { get; set; }
    public DateTime CreatedAt { get; set; }
}

public class AIUsageLogDto
{
    public Guid Id { get; set; }
    public Guid UserId { get; set; }
    public string AIProvider { get; set; } = string.Empty;
    public string OperationType { get; set; } = string.Empty;
    public int TokensUsed { get; set; }
    public decimal Cost { get; set; }
    public DateTime CreatedAt { get; set; }
}

public class AIProviderResponse<T>
{
    public bool Success { get; set; }
    public T? Data { get; set; }
    public string ErrorMessage { get; set; } = string.Empty;
    public int TokensUsed { get; set; }
    public decimal EstimatedCost { get; set; }
    public string Provider { get; set; } = string.Empty;
}

public class AIUsageStats
{
    public string Provider { get; set; } = string.Empty;
    public int TotalRequests { get; set; }
    public int TotalTokens { get; set; }
    public decimal TotalCost { get; set; }
    public DateTime PeriodStart { get; set; }
    public DateTime PeriodEnd { get; set; }
    public Dictionary<string, int> OperationCounts { get; set; } = new();
}