using InterviewApp.Core.DTOs;
using InterviewApp.Infrastructure.Services;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Logging;
using Moq;
using Xunit;

namespace InterviewApp.Tests.Services;

public class EmailServiceTests
{
    private readonly Mock<IConfiguration> _mockConfiguration;
    private readonly Mock<ILogger<EmailService>> _mockLogger;
    private readonly EmailService _emailService;

    public EmailServiceTests()
    {
        _mockConfiguration = new Mock<IConfiguration>();
        _mockLogger = new Mock<ILogger<EmailService>>();

        // Setup configuration
        SetupConfiguration();

        _emailService = new EmailService(_mockConfiguration.Object, _mockLogger.Object);
    }

    [Fact]
    public void GenerateAssessmentReportHtml_ValidAssessment_ReturnsFormattedHtml()
    {
        // Arrange
        var assessment = CreateSampleAssessment();

        // Act
        var result = _emailService.GetType()
            .GetMethod("GenerateAssessmentReportHtml", System.Reflection.BindingFlags.NonPublic | System.Reflection.BindingFlags.Instance)
            ?.Invoke(_emailService, new object[] { assessment }) as string;

        // Assert
        Assert.NotNull(result);
        Assert.Contains("Interview Assessment Report", result);
        Assert.Contains(assessment.InterviewSummary.CandidateName, result);
        Assert.Contains(assessment.CompositeScore.ToString(), result);
        Assert.Contains(assessment.FinalRecommendation, result);
        Assert.Contains("<!DOCTYPE html>", result);
        Assert.Contains("</html>", result);
    }

    [Fact]
    public void GenerateCompletionNotificationHtml_ValidSummary_ReturnsFormattedHtml()
    {
        // Arrange
        var summary = new InterviewSummaryDto
        {
            CandidateName = "John Doe",
            InterviewDate = DateTime.Now,
            Duration = TimeSpan.FromMinutes(45),
            Technologies = new List<string> { "C#", "React", "SQL" }
        };

        // Act
        var result = _emailService.GetType()
            .GetMethod("GenerateCompletionNotificationHtml", System.Reflection.BindingFlags.NonPublic | System.Reflection.BindingFlags.Instance)
            ?.Invoke(_emailService, new object[] { summary }) as string;

        // Assert
        Assert.NotNull(result);
        Assert.Contains("Interview Completed", result);
        Assert.Contains(summary.CandidateName, result);
        Assert.Contains("45 minutes", result);
        Assert.Contains("C#, React, SQL", result);
    }

    [Fact]
    public void GenerateFeedbackConfirmationHtml_ValidData_ReturnsFormattedHtml()
    {
        // Arrange
        var candidateName = "Jane Smith";
        var interviewDate = DateTime.Now;

        // Act
        var result = _emailService.GetType()
            .GetMethod("GenerateFeedbackConfirmationHtml", System.Reflection.BindingFlags.NonPublic | System.Reflection.BindingFlags.Instance)
            ?.Invoke(_emailService, new object[] { candidateName, interviewDate }) as string;

        // Assert
        Assert.NotNull(result);
        Assert.Contains("Feedback Submitted Successfully", result);
        Assert.Contains(candidateName, result);
        Assert.Contains("Thank you for submitting your feedback", result);
    }

    [Fact]
    public void EmailService_Constructor_ConfiguresSmtpClientCorrectly()
    {
        // Arrange & Act
        var emailService = new EmailService(_mockConfiguration.Object, _mockLogger.Object);

        // Assert
        Assert.NotNull(emailService);
        // Note: We can't directly test SMTP client configuration due to private fields,
        // but we can verify the service was created without exceptions
    }

    [Theory]
    [InlineData("")]
    [InlineData(null)]
    public void EmailService_Constructor_HandlesEmptyConfiguration(string? configValue)
    {
        // Arrange
        var mockConfig = new Mock<IConfiguration>();
        mockConfig.Setup(c => c["Email:SmtpHost"]).Returns(configValue);
        mockConfig.Setup(c => c["Email:SmtpPort"]).Returns(configValue);
        mockConfig.Setup(c => c["Email:EnableSsl"]).Returns(configValue);
        mockConfig.Setup(c => c["Email:Username"]).Returns(configValue);
        mockConfig.Setup(c => c["Email:Password"]).Returns(configValue);
        mockConfig.Setup(c => c["Email:FromAddress"]).Returns(configValue);

        // Act & Assert
        var emailService = new EmailService(mockConfig.Object, _mockLogger.Object);
        Assert.NotNull(emailService);
    }

    [Fact]
    public void ComprehensiveAssessmentDto_AllProperties_AreIncludedInHtml()
    {
        // Arrange
        var assessment = CreateDetailedAssessment();

        // Act
        var result = _emailService.GetType()
            .GetMethod("GenerateAssessmentReportHtml", System.Reflection.BindingFlags.NonPublic | System.Reflection.BindingFlags.Instance)
            ?.Invoke(_emailService, new object[] { assessment }) as string;

        // Assert
        Assert.NotNull(result);
        
        // Check interview summary
        Assert.Contains(assessment.InterviewSummary.CandidateName, result);
        Assert.Contains(assessment.InterviewSummary.HRName, result);
        
        // Check ratings
        Assert.Contains(assessment.InterviewerFeedback.TechnicalRating.ToString(), result);
        Assert.Contains(assessment.InterviewerFeedback.CommunicationRating.ToString(), result);
        Assert.Contains(assessment.InterviewerFeedback.OverallRating.ToString(), result);
        
        // Check AI assessment
        Assert.Contains(assessment.AIAssessment.TechnicalScore.ToString(), result);
        Assert.Contains(assessment.AIAssessment.CommunicationScore.ToString(), result);
        Assert.Contains(assessment.AIAssessment.ProblemSolvingScore.ToString(), result);
        
        // Check highlights and concerns
        foreach (var highlight in assessment.KeyHighlights)
        {
            Assert.Contains(highlight, result);
        }
        
        foreach (var concern in assessment.ConcernAreas)
        {
            Assert.Contains(concern, result);
        }
    }

    private void SetupConfiguration()
    {
        _mockConfiguration.Setup(c => c["Email:SmtpHost"]).Returns("smtp.test.com");
        _mockConfiguration.Setup(c => c["Email:SmtpPort"]).Returns("587");
        _mockConfiguration.Setup(c => c["Email:EnableSsl"]).Returns("true");
        _mockConfiguration.Setup(c => c["Email:Username"]).Returns("test@test.com");
        _mockConfiguration.Setup(c => c["Email:Password"]).Returns("testpassword");
        _mockConfiguration.Setup(c => c["Email:FromAddress"]).Returns("noreply@test.com");
        _mockConfiguration.Setup(c => c["Email:TestRecipient"]).Returns("test@test.com");
    }

    private ComprehensiveAssessmentDto CreateSampleAssessment()
    {
        return new ComprehensiveAssessmentDto
        {
            InterviewSummary = new InterviewSummaryDto
            {
                CandidateName = "John Doe",
                InterviewDate = DateTime.Now,
                Duration = TimeSpan.FromMinutes(45),
                Technologies = new List<string> { "C#", "React" },
                HRName = "HR Manager",
                HREmail = "hr@test.com"
            },
            InterviewerFeedback = new FeedbackResponseDto
            {
                TechnicalRating = 8,
                CommunicationRating = 7,
                OverallRating = 8,
                InterviewerFeedback = "Strong technical candidate"
            },
            AIAssessment = new AIAssessment
            {
                TechnicalScore = 8,
                CommunicationScore = 7,
                ProblemSolvingScore = 8
            },
            CompositeScore = 8,
            FinalRecommendation = "Strong Hire",
            KeyHighlights = new List<string> { "Excellent problem solving", "Strong communication" },
            ConcernAreas = new List<string> { "Limited experience with microservices" }
        };
    }

    private ComprehensiveAssessmentDto CreateDetailedAssessment()
    {
        return new ComprehensiveAssessmentDto
        {
            InterviewSummary = new InterviewSummaryDto
            {
                CandidateName = "Jane Smith",
                CandidateEmail = "jane@test.com",
                InterviewDate = DateTime.Now,
                Duration = TimeSpan.FromMinutes(60),
                Technologies = new List<string> { "C#", "React", "SQL", "Azure" },
                ExperienceLevel = "Senior",
                HRName = "Alice Johnson",
                HREmail = "alice@test.com"
            },
            InterviewerFeedback = new FeedbackResponseDto
            {
                TechnicalRating = 9,
                CommunicationRating = 8,
                OverallRating = 9,
                InterviewerFeedback = "Exceptional candidate with deep technical knowledge and excellent communication skills. Demonstrated strong problem-solving abilities.",
                InterviewerName = "Bob Interviewer"
            },
            AIAssessment = new AIAssessment
            {
                TechnicalScore = 9,
                CommunicationScore = 8,
                ProblemSolvingScore = 9,
                TechnicalFeedback = "Demonstrated excellent understanding of software architecture patterns and best practices.",
                CommunicationFeedback = "Clear and articulate responses, good at explaining complex concepts.",
                StrengthsIdentified = "System design, algorithm optimization, leadership experience",
                AreasForImprovement = "Could benefit from more hands-on experience with cloud-native technologies",
                OverallAssessment = "Strong senior-level candidate with excellent technical and soft skills",
                RecommendForHiring = true
            },
            CompositeScore = 9,
            FinalRecommendation = "Strong Hire - Excellent candidate for senior position",
            KeyHighlights = new List<string> 
            { 
                "Exceptional system design skills",
                "Strong leadership experience",
                "Excellent problem-solving approach",
                "Clear communication style"
            },
            ConcernAreas = new List<string> 
            { 
                "Limited cloud-native experience",
                "May need mentoring on company-specific processes"
            }
        };
    }
}