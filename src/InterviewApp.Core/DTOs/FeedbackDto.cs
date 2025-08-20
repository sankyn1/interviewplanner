using System.ComponentModel.DataAnnotations;

namespace InterviewApp.Core.DTOs;

public class FeedbackSubmissionDto
{
    [Range(1, 10, ErrorMessage = "Technical rating must be between 1 and 10")]
    public int TechnicalRating { get; set; }
    
    [Range(1, 10, ErrorMessage = "Communication rating must be between 1 and 10")]
    public int CommunicationRating { get; set; }
    
    [Range(1, 10, ErrorMessage = "Overall rating must be between 1 and 10")]
    public int OverallRating { get; set; }
    
    [Required(ErrorMessage = "Interviewer feedback is required")]
    [StringLength(2000, ErrorMessage = "Feedback cannot exceed 2000 characters")]
    public string InterviewerFeedback { get; set; } = string.Empty;
    
    public List<string> StrengthsNoted { get; set; } = new();
    public List<string> AreasForImprovement { get; set; } = new();
    public bool RecommendForHiring { get; set; }
}

public class FeedbackResponseDto
{
    public Guid Id { get; set; }
    public Guid InterviewSessionId { get; set; }
    public Guid InterviewerId { get; set; }
    public string InterviewerName { get; set; } = string.Empty;
    public int TechnicalRating { get; set; }
    public int CommunicationRating { get; set; }
    public int OverallRating { get; set; }
    public string InterviewerFeedback { get; set; } = string.Empty;
    public AIAssessment? AIAssessment { get; set; }
    public DateTime CreatedAt { get; set; }
    public InterviewSummaryDto? InterviewSummary { get; set; }
}

public class InterviewSummaryDto
{
    public Guid InterviewId { get; set; }
    public string CandidateName { get; set; } = string.Empty;
    public string CandidateEmail { get; set; } = string.Empty;
    public List<string> Technologies { get; set; } = new();
    public string ExperienceLevel { get; set; } = string.Empty;
    public DateTime InterviewDate { get; set; }
    public TimeSpan Duration { get; set; }
    public string HRName { get; set; } = string.Empty;
    public string HREmail { get; set; } = string.Empty;
}

public class ComprehensiveAssessmentDto
{
    public InterviewSummaryDto InterviewSummary { get; set; } = new();
    public FeedbackResponseDto InterviewerFeedback { get; set; } = new();
    public AIAssessment AIAssessment { get; set; } = new();
    public string FinalRecommendation { get; set; } = string.Empty;
    public int CompositeScore { get; set; }
    public List<string> KeyHighlights { get; set; } = new();
    public List<string> ConcernAreas { get; set; } = new();
}

