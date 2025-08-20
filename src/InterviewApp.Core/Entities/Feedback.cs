using System.ComponentModel.DataAnnotations;

namespace InterviewApp.Core.Entities;

public class Feedback
{
    public Guid Id { get; set; }
    public Guid InterviewSessionId { get; set; }
    public Guid InterviewerId { get; set; }
    
    [Range(1, 10)]
    public int TechnicalRating { get; set; } // 1-10
    
    [Range(1, 10)]
    public int CommunicationRating { get; set; } // 1-10
    
    [Range(1, 10)]
    public int OverallRating { get; set; } // 1-10
    public string InterviewerFeedback { get; set; } = string.Empty;
    public string AIAssessment { get; set; } = string.Empty; // JSON string
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    
    // Navigation Properties
    public InterviewSession InterviewSession { get; set; } = null!;
    public User Interviewer { get; set; } = null!;
}