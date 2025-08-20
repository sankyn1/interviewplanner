using InterviewApp.Core.Entities;

namespace InterviewApp.Core.DTOs;

public class InterviewDto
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
    public DateTime CreatedAt { get; set; }
    
    // Navigation Properties
    public UserListDto? HR { get; set; }
    public UserListDto? Interviewer { get; set; }
    public InterviewSessionDto? Session { get; set; }
}

public class CreateInterviewDto
{
    public Guid InterviewerId { get; set; }
    public string CandidateName { get; set; } = string.Empty;
    public string CandidateEmail { get; set; } = string.Empty;
    public string CandidateResume { get; set; } = string.Empty;
    public List<string> RequiredTechnologies { get; set; } = new();
    public ExperienceLevel ExperienceLevel { get; set; }
    public DateTime ScheduledAt { get; set; }
}

public class UpdateInterviewDto
{
    public Guid? InterviewerId { get; set; }
    public string? CandidateName { get; set; }
    public string? CandidateEmail { get; set; }
    public string? CandidateResume { get; set; }
    public List<string>? RequiredTechnologies { get; set; }
    public ExperienceLevel? ExperienceLevel { get; set; }
    public DateTime? ScheduledAt { get; set; }
    public InterviewStatus? Status { get; set; }
}

public class InterviewSessionDto
{
    public Guid Id { get; set; }
    public Guid InterviewId { get; set; }
    public DateTime StartedAt { get; set; }
    public DateTime? EndedAt { get; set; }
    public string RecordingUrl { get; set; } = string.Empty;
    public string Transcription { get; set; } = string.Empty;
    public string AIGeneratedQuestions { get; set; } = string.Empty;
    public string DatabaseQuestionsUsed { get; set; } = string.Empty;
    public SessionStatus Status { get; set; }
    
    public InterviewDto? Interview { get; set; }
    public FeedbackDto? Feedback { get; set; }
}

public class FeedbackDto
{
    public Guid Id { get; set; }
    public Guid InterviewSessionId { get; set; }
    public Guid InterviewerId { get; set; }
    public int TechnicalRating { get; set; }
    public int CommunicationRating { get; set; }
    public int OverallRating { get; set; }
    public string InterviewerFeedback { get; set; } = string.Empty;
    public string AIAssessment { get; set; } = string.Empty;
    public DateTime CreatedAt { get; set; }
    
    public UserListDto? Interviewer { get; set; }
}

public class InterviewListDto
{
    public Guid Id { get; set; }
    public string CandidateName { get; set; } = string.Empty;
    public string CandidateEmail { get; set; } = string.Empty;
    public List<string> RequiredTechnologies { get; set; } = new();
    public ExperienceLevel ExperienceLevel { get; set; }
    public DateTime ScheduledAt { get; set; }
    public InterviewStatus Status { get; set; }
    public string HRName { get; set; } = string.Empty;
    public string InterviewerName { get; set; } = string.Empty;
    public DateTime CreatedAt { get; set; }
}

public class InterviewFilterDto
{
    public InterviewStatus? Status { get; set; }
    public Guid? HRId { get; set; }
    public Guid? InterviewerId { get; set; }
    public DateTime? FromDate { get; set; }
    public DateTime? ToDate { get; set; }
    public List<string>? Technologies { get; set; }
    public ExperienceLevel? ExperienceLevel { get; set; }
    public int Page { get; set; } = 1;
    public int PageSize { get; set; } = 10;
}

public class ResumeUploadDto
{
    public string FileName { get; set; } = string.Empty;
    public string ContentType { get; set; } = string.Empty;
    public byte[] Content { get; set; } = Array.Empty<byte>();
}