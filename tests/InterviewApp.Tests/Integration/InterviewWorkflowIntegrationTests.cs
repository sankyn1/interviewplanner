using InterviewApp.Core.DTOs;
using InterviewApp.Core.Entities;
using InterviewApp.Infrastructure.Data;
using InterviewApp.Infrastructure.Services;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;
using Moq;
using Xunit;

namespace InterviewApp.Tests.Integration;

public class InterviewWorkflowIntegrationTests : IDisposable
{
    private readonly ApplicationDbContext _context;
    private readonly InterviewService _interviewService;
    private readonly Mock<ILogger<InterviewService>> _mockLogger;
    private readonly Guid _testHRId = Guid.NewGuid();
    private readonly Guid _testInterviewerId = Guid.NewGuid();

    public InterviewWorkflowIntegrationTests()
    {
        var options = new DbContextOptionsBuilder<ApplicationDbContext>()
            .UseInMemoryDatabase(databaseName: Guid.NewGuid().ToString())
            .Options;

        _context = new ApplicationDbContext(options);
        _mockLogger = new Mock<ILogger<InterviewService>>();
        _interviewService = new InterviewService(_context, _mockLogger.Object);

        SeedTestData();
    }

    private void SeedTestData()
    {
        var hrUser = new User
        {
            Id = _testHRId,
            Email = "hr@test.com",
            FirstName = "HR",
            LastName = "User",
            Role = UserRole.HR,
            IsActive = true,
            CreatedAt = DateTime.UtcNow,
            UpdatedAt = DateTime.UtcNow
        };

        var interviewerUser = new User
        {
            Id = _testInterviewerId,
            Email = "interviewer@test.com",
            FirstName = "Interviewer",
            LastName = "User",
            Role = UserRole.Interviewer,
            IsActive = true,
            CreatedAt = DateTime.UtcNow,
            UpdatedAt = DateTime.UtcNow
        };

        _context.Users.AddRange(hrUser, interviewerUser);
        _context.SaveChanges();
    }

    [Fact]
    public async Task CompleteInterviewWorkflow_FromCreationToCompletion_WorksCorrectly()
    {
        // Step 1: HR creates an interview
        var createDto = new CreateInterviewDto
        {
            InterviewerId = _testInterviewerId,
            CandidateName = "John Doe",
            CandidateEmail = "john.doe@example.com",
            CandidateResume = "Initial resume content",
            RequiredTechnologies = new List<string> { "C#", "Angular", "SQL" },
            ExperienceLevel = ExperienceLevel.Senior,
            ScheduledAt = DateTime.UtcNow.AddDays(1)
        };

        var createdInterview = await _interviewService.CreateInterviewAsync(createDto, _testHRId);
        
        Assert.NotNull(createdInterview);
        Assert.Equal(InterviewStatus.Scheduled, createdInterview.Status);
        Assert.NotEmpty(createdInterview.MeetingLink);

        // Step 2: HR uploads candidate resume
        var resumeDto = new ResumeUploadDto
        {
            FileName = "john_doe_resume.pdf",
            ContentType = "application/pdf",
            Content = System.Text.Encoding.UTF8.GetBytes("Updated resume content with more details")
        };

        var uploadResult = await _interviewService.UploadResumeAsync(createdInterview.Id, resumeDto, _testHRId);
        Assert.Contains("john_doe_resume.pdf", uploadResult);

        // Step 3: HR updates candidate information
        var updateDto = new UpdateInterviewDto
        {
            CandidateName = "John Michael Doe",
            CandidateEmail = "john.m.doe@example.com",
            RequiredTechnologies = new List<string> { "C#", "Angular", "SQL", "Azure" }
        };

        var updatedInterview = await _interviewService.UpdateInterviewAsync(createdInterview.Id, updateDto, _testHRId);
        Assert.Equal("John Michael Doe", updatedInterview.CandidateName);
        Assert.Equal("john.m.doe@example.com", updatedInterview.CandidateEmail);
        Assert.Contains("Azure", updatedInterview.RequiredTechnologies);

        // Step 4: Interviewer starts the interview
        var startResult = await _interviewService.StartInterviewAsync(createdInterview.Id, _testInterviewerId);
        Assert.True(startResult);

        var inProgressInterview = await _interviewService.GetInterviewByIdAsync(createdInterview.Id);
        Assert.Equal(InterviewStatus.InProgress, inProgressInterview!.Status);

        // Step 5: Interviewer completes the interview
        var completeResult = await _interviewService.CompleteInterviewAsync(createdInterview.Id, _testInterviewerId);
        Assert.True(completeResult);

        var completedInterview = await _interviewService.GetInterviewByIdAsync(createdInterview.Id);
        Assert.Equal(InterviewStatus.Completed, completedInterview!.Status);

        // Step 6: Verify final state
        Assert.Equal("John Michael Doe", completedInterview.CandidateName);
        Assert.Equal("john.m.doe@example.com", completedInterview.CandidateEmail);
        Assert.Equal(4, completedInterview.RequiredTechnologies.Count);
        Assert.Equal(ExperienceLevel.Senior, completedInterview.ExperienceLevel);
        Assert.NotNull(completedInterview.HR);
        Assert.NotNull(completedInterview.Interviewer);
    }

    [Fact]
    public async Task InterviewCancellationWorkflow_WorksCorrectly()
    {
        // Step 1: Create interview
        var createDto = new CreateInterviewDto
        {
            InterviewerId = _testInterviewerId,
            CandidateName = "Jane Smith",
            CandidateEmail = "jane.smith@example.com",
            RequiredTechnologies = new List<string> { "Python", "Django" },
            ExperienceLevel = ExperienceLevel.Mid,
            ScheduledAt = DateTime.UtcNow.AddDays(2)
        };

        var createdInterview = await _interviewService.CreateInterviewAsync(createDto, _testHRId);

        // Step 2: Cancel interview
        var cancelResult = await _interviewService.CancelInterviewAsync(
            createdInterview.Id, 
            _testHRId, 
            "Candidate requested reschedule"
        );
        Assert.True(cancelResult);

        // Step 3: Verify cancellation
        var cancelledInterview = await _interviewService.GetInterviewByIdAsync(createdInterview.Id);
        Assert.Equal(InterviewStatus.Cancelled, cancelledInterview!.Status);

        // Step 4: Verify cancelled interview appears in HR's list
        var hrInterviews = await _interviewService.GetInterviewsByHRAsync(_testHRId, InterviewStatus.Cancelled);
        Assert.Single(hrInterviews);
        Assert.Equal("Jane Smith", hrInterviews.First().CandidateName);
    }

    [Fact]
    public async Task MultipleInterviewsManagement_WorksCorrectly()
    {
        // Create multiple interviews
        var interviews = new List<InterviewDto>();
        
        for (int i = 1; i <= 3; i++)
        {
            var createDto = new CreateInterviewDto
            {
                InterviewerId = _testInterviewerId,
                CandidateName = $"Candidate {i}",
                CandidateEmail = $"candidate{i}@example.com",
                RequiredTechnologies = new List<string> { "C#", "React" },
                ExperienceLevel = ExperienceLevel.Mid,
                ScheduledAt = DateTime.UtcNow.AddDays(i)
            };

            var interview = await _interviewService.CreateInterviewAsync(createDto, _testHRId);
            interviews.Add(interview);
        }

        // Test HR can see all their interviews
        var hrInterviews = await _interviewService.GetInterviewsByHRAsync(_testHRId);
        Assert.Equal(3, hrInterviews.Count);

        // Test Interviewer can see all assigned interviews
        var interviewerInterviews = await _interviewService.GetInterviewsByInterviewerAsync(_testInterviewerId);
        Assert.Equal(3, interviewerInterviews.Count);

        // Test upcoming interviews
        var upcomingInterviews = await _interviewService.GetUpcomingInterviewsAsync(_testHRId, UserRole.HR);
        Assert.Equal(3, upcomingInterviews.Count);
        Assert.All(upcomingInterviews, interview => 
            Assert.True(interview.ScheduledAt > DateTime.UtcNow));

        // Start one interview
        await _interviewService.StartInterviewAsync(interviews[0].Id, _testInterviewerId);

        // Test filtering by status
        var scheduledInterviews = await _interviewService.GetInterviewsByHRAsync(_testHRId, InterviewStatus.Scheduled);
        Assert.Equal(2, scheduledInterviews.Count);

        var inProgressInterviews = await _interviewService.GetInterviewsByHRAsync(_testHRId, InterviewStatus.InProgress);
        Assert.Single(inProgressInterviews);
    }

    [Fact]
    public async Task ResumeManagement_WorksCorrectly()
    {
        // Create interview
        var createDto = new CreateInterviewDto
        {
            InterviewerId = _testInterviewerId,
            CandidateName = "Resume Test Candidate",
            CandidateEmail = "resume.test@example.com",
            RequiredTechnologies = new List<string> { "Java", "Spring" },
            ExperienceLevel = ExperienceLevel.Senior,
            ScheduledAt = DateTime.UtcNow.AddDays(1)
        };

        var interview = await _interviewService.CreateInterviewAsync(createDto, _testHRId);

        // Upload resume
        var resumeContent = System.Text.Encoding.UTF8.GetBytes("Detailed resume content with experience and skills");
        var resumeDto = new ResumeUploadDto
        {
            FileName = "detailed_resume.pdf",
            ContentType = "application/pdf",
            Content = resumeContent
        };

        await _interviewService.UploadResumeAsync(interview.Id, resumeDto, _testHRId);

        // Retrieve resume
        var retrievedResume = await _interviewService.GetResumeAsync(interview.Id, _testHRId);
        Assert.NotNull(retrievedResume);
        Assert.Equal(resumeContent, retrievedResume);

        // Verify interviewer can also access resume
        var interviewerResumeAccess = await _interviewService.GetResumeAsync(interview.Id, _testInterviewerId);
        Assert.NotNull(interviewerResumeAccess);
        Assert.Equal(resumeContent, interviewerResumeAccess);
    }

    [Fact]
    public async Task AccessControlValidation_WorksCorrectly()
    {
        // Create interview
        var createDto = new CreateInterviewDto
        {
            InterviewerId = _testInterviewerId,
            CandidateName = "Access Test Candidate",
            CandidateEmail = "access.test@example.com",
            RequiredTechnologies = new List<string> { "Node.js" },
            ExperienceLevel = ExperienceLevel.Junior,
            ScheduledAt = DateTime.UtcNow.AddDays(1)
        };

        var interview = await _interviewService.CreateInterviewAsync(createDto, _testHRId);

        // Test HR access
        var hrCanAccess = await _interviewService.CanUserAccessInterviewAsync(interview.Id, _testHRId, UserRole.HR);
        Assert.True(hrCanAccess);

        var hrCanModify = await _interviewService.CanUserModifyInterviewAsync(interview.Id, _testHRId, UserRole.HR);
        Assert.True(hrCanModify);

        // Test Interviewer access
        var interviewerCanAccess = await _interviewService.CanUserAccessInterviewAsync(interview.Id, _testInterviewerId, UserRole.Interviewer);
        Assert.True(interviewerCanAccess);

        var interviewerCanModify = await _interviewService.CanUserModifyInterviewAsync(interview.Id, _testInterviewerId, UserRole.Interviewer);
        Assert.True(interviewerCanModify); // Should be true for scheduled interviews

        // Test unauthorized user
        var unauthorizedUserId = Guid.NewGuid();
        var unauthorizedCanAccess = await _interviewService.CanUserAccessInterviewAsync(interview.Id, unauthorizedUserId, UserRole.HR);
        Assert.False(unauthorizedCanAccess);

        // Start interview and test interviewer modification rights
        await _interviewService.StartInterviewAsync(interview.Id, _testInterviewerId);
        
        var interviewerCanModifyInProgress = await _interviewService.CanUserModifyInterviewAsync(interview.Id, _testInterviewerId, UserRole.Interviewer);
        Assert.False(interviewerCanModifyInProgress); // Should be false for in-progress interviews
    }

    [Fact]
    public async Task MeetingLinkGeneration_WorksCorrectly()
    {
        // Create interview
        var createDto = new CreateInterviewDto
        {
            InterviewerId = _testInterviewerId,
            CandidateName = "Meeting Link Test",
            CandidateEmail = "meeting.test@example.com",
            RequiredTechnologies = new List<string> { "Go" },
            ExperienceLevel = ExperienceLevel.Mid,
            ScheduledAt = DateTime.UtcNow.AddDays(1)
        };

        var interview = await _interviewService.CreateInterviewAsync(createDto, _testHRId);

        // Test meeting link generation
        var meetingLink = await _interviewService.GetMeetingLinkAsync(interview.Id, _testHRId);
        Assert.NotNull(meetingLink);
        Assert.StartsWith("https://interview.app/meeting/", meetingLink);

        // Test interviewer can also get meeting link
        var interviewerMeetingLink = await _interviewService.GetMeetingLinkAsync(interview.Id, _testInterviewerId);
        Assert.Equal(meetingLink, interviewerMeetingLink);
    }

    [Fact]
    public async Task InterviewFiltering_WorksCorrectly()
    {
        // Create interviews with different properties
        var interviews = new[]
        {
            new CreateInterviewDto
            {
                InterviewerId = _testInterviewerId,
                CandidateName = "Filter Test 1",
                CandidateEmail = "filter1@example.com",
                RequiredTechnologies = new List<string> { "C#", "Azure" },
                ExperienceLevel = ExperienceLevel.Junior,
                ScheduledAt = DateTime.UtcNow.AddDays(1)
            },
            new CreateInterviewDto
            {
                InterviewerId = _testInterviewerId,
                CandidateName = "Filter Test 2",
                CandidateEmail = "filter2@example.com",
                RequiredTechnologies = new List<string> { "Python", "AWS" },
                ExperienceLevel = ExperienceLevel.Senior,
                ScheduledAt = DateTime.UtcNow.AddDays(2)
            },
            new CreateInterviewDto
            {
                InterviewerId = _testInterviewerId,
                CandidateName = "Filter Test 3",
                CandidateEmail = "filter3@example.com",
                RequiredTechnologies = new List<string> { "C#", "React" },
                ExperienceLevel = ExperienceLevel.Mid,
                ScheduledAt = DateTime.UtcNow.AddDays(3)
            }
        };

        var createdInterviews = new List<InterviewDto>();
        foreach (var dto in interviews)
        {
            var interview = await _interviewService.CreateInterviewAsync(dto, _testHRId);
            createdInterviews.Add(interview);
        }

        // Cancel one interview
        await _interviewService.CancelInterviewAsync(createdInterviews[1].Id, _testHRId, "Test cancellation");

        // Test filtering
        var filter = new InterviewFilterDto
        {
            HRId = _testHRId,
            Status = InterviewStatus.Scheduled,
            ExperienceLevel = ExperienceLevel.Junior,
            Page = 1,
            PageSize = 10
        };

        var (filteredInterviews, totalCount) = await _interviewService.GetInterviewsAsync(filter);
        Assert.Single(filteredInterviews);
        Assert.Equal("Filter Test 1", filteredInterviews.First().CandidateName);
        Assert.Equal(1, totalCount);

        // Test technology filtering
        var techFilter = new InterviewFilterDto
        {
            HRId = _testHRId,
            Technologies = new List<string> { "C#" },
            Page = 1,
            PageSize = 10
        };

        var (techFilteredInterviews, techTotalCount) = await _interviewService.GetInterviewsAsync(techFilter);
        Assert.Equal(2, techFilteredInterviews.Count); // Two interviews have C#
        Assert.Equal(2, techTotalCount);
    }

    public void Dispose()
    {
        _context.Dispose();
    }
}