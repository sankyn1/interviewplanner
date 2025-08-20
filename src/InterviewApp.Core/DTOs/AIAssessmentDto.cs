using System.ComponentModel.DataAnnotations;

namespace InterviewApp.Core.DTOs;

public class AIAssessment
{
    public int TechnicalScore { get; set; }
    public int CommunicationScore { get; set; }
    public int ProblemSolvingScore { get; set; }
    public string TechnicalFeedback { get; set; } = string.Empty;
    public string CommunicationFeedback { get; set; } = string.Empty;
    public string StrengthsIdentified { get; set; } = string.Empty;
    public string AreasForImprovement { get; set; } = string.Empty;
    public string OverallAssessment { get; set; } = string.Empty;
    public bool RecommendForHiring { get; set; }
    public string AIProvider { get; set; } = string.Empty;
    public DateTime GeneratedAt { get; set; }
}

public class AssessmentContext
{
    public string CandidateName { get; set; } = string.Empty;
    public List<string> Technologies { get; set; } = new();
    public string ExperienceLevel { get; set; } = string.Empty;
    public List<QuestionDetailsDto> QuestionsAsked { get; set; } = new();
    public TimeSpan InterviewDuration { get; set; }
    public string JobDescription { get; set; } = string.Empty;
}