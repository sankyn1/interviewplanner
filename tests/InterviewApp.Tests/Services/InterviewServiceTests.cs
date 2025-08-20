using InterviewApp.Core.DTOs;
using InterviewApp.Core.Entities;
using InterviewApp.Infrastructure.Data;
using InterviewApp.Infrastructure.Services;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;
using Moq;
using Xunit;

namespace InterviewApp.Tests.Services;

public class InterviewServiceTests : IDisposable
{
    private readonly ApplicationDbContext _context;
    private readonly InterviewService _service;
    private readonly Mock<ILogger<InterviewService>> _mockLogger;
    private readonly Guid _testHRId = Guid.NewGuid();
    private readonly Guid _testInterviewerId = Guid.NewGuid();
    private readonly Guid _testSuperAdminId = Guid.NewGuid();

    public InterviewServiceTests()
    {
        var options = new DbContextOptionsBuilder<ApplicationDbContext>()
            .UseInMemoryDatabase(databaseName: Guid.NewGuid().ToString())
            .Options;

        _context = new ApplicationDbContext(options);
        _mockLogger = new Mock<ILogger<InterviewService>>();
        _service = new InterviewService(_context, _mockLogger.Object);

        SeedTestData();
    }

    private void SeedTestData()
    {
        // Create test users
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

        var superAdminUser = new User
        {
            Id = _testSuperAdminId,
            Email = "admin@test.com",
            FirstName = "Super",
            LastName = "Admin",
            Role = UserRole.SuperAdmin,
            IsActive = true,
            CreatedAt = DateTime.UtcNow,
            UpdatedAt = DateTime.UtcNow
        };

        _context.Users.AddRange(hrUser, interviewerUser, superAdminUser);
        _context.SaveChanges();
    }

    [Fact]
    public async Task CreateInterviewAsync_ValidData_CreatesInterview()
    {
        // Arrange
        var createDto = new CreateInterviewDto
        {
            InterviewerId = _testInterviewerId,
            CandidateName = "John Doe",
            CandidateEmail = "john.doe@example.com",
            CandidateResume = "Resume content",
            RequiredTechnologies = new List<string> { "C#", "Angular" },
            ExperienceLevel = ExperienceLevel.Mid,
            ScheduledAt = DateTime.UtcNow.AddDays(1)
        };

        // Act
        var result = await _service.CreateInterviewAsync(createDto, _testHRId);

        // Assert
        Assert.NotNull(result);
        Assert.Equal(createDto.CandidateName, result.CandidateName);
        Assert.Equal(createDto.CandidateEmail, result.CandidateEmail);
        Assert.Equal(createDto.RequiredTechnologies, result.RequiredTechnologies);
        Assert.Equal(InterviewStatus.Scheduled, result.Status);
        Assert.Equal(_testHRId, result.HRId);
        Assert.Equal(_testInterviewerId, result.InterviewerId);

        // Verify in database
        var dbInterview = await _context.Interviews.FindAsync(result.Id);
        Assert.NotNull(dbInterview);
        Assert.Equal(createDto.CandidateName, dbInterview.CandidateName);
    }

    [Fact]
    public async Task CreateInterviewAsync_InvalidInterviewer_ThrowsArgumentException()
    {
        // Arrange
        var createDto = new CreateInterviewDto
        {
            InterviewerId = Guid.NewGuid(), // Non-existent interviewer
            CandidateName = "John Doe",
            CandidateEmail = "john.doe@example.com",
            RequiredTechnologies = new List<string> { "C#" },
            ExperienceLevel = ExperienceLevel.Mid,
            ScheduledAt = DateTime.UtcNow.AddDays(1)
        };

        // Act & Assert
        await Assert.ThrowsAsync<ArgumentException>(() => 
            _service.CreateInterviewAsync(createDto, _testHRId));
    }

    [Fact]
    public async Task GetInterviewByIdAsync_ValidId_ReturnsInterview()
    {
        // Arrange
        var createDto = new CreateInterviewDto
        {
            InterviewerId = _testInterviewerId,
            CandidateName = "John Doe",
            CandidateEmail = "john.doe@example.com",
            RequiredTechnologies = new List<string> { "C#", "Angular" },
            ExperienceLevel = ExperienceLevel.Mid,
            ScheduledAt = DateTime.UtcNow.AddDays(1)
        };

        var createdInterview = await _service.CreateInterviewAsync(createDto, _testHRId);

        // Act
        var result = await _service.GetInterviewByIdAsync(createdInterview.Id);

        // Assert
        Assert.NotNull(result);
        Assert.Equal(createdInterview.Id, result.Id);
        Assert.Equal(createDto.CandidateName, result.CandidateName);
    }

    [Fact]
    public async Task GetInterviewByIdAsync_InvalidId_ReturnsNull()
    {
        // Act
        var result = await _service.GetInterviewByIdAsync(Guid.NewGuid());

        // Assert
        Assert.Null(result);
    }

    [Fact]
    public async Task UpdateInterviewAsync_ValidData_UpdatesInterview()
    {
        // Arrange
        var createDto = new CreateInterviewDto
        {
            InterviewerId = _testInterviewerId,
            CandidateName = "John Doe",
            CandidateEmail = "john.doe@example.com",
            RequiredTechnologies = new List<string> { "C#" },
            ExperienceLevel = ExperienceLevel.Mid,
            ScheduledAt = DateTime.UtcNow.AddDays(1)
        };

        var createdInterview = await _service.CreateInterviewAsync(createDto, _testHRId);

        var updateDto = new UpdateInterviewDto
        {
            CandidateName = "Jane Smith",
            CandidateEmail = "jane.smith@example.com"
        };

        // Act
        var result = await _service.UpdateInterviewAsync(createdInterview.Id, updateDto, _testHRId);

        // Assert
        Assert.NotNull(result);
        Assert.Equal("Jane Smith", result.CandidateName);
        Assert.Equal("jane.smith@example.com", result.CandidateEmail);
    }

    [Fact]
    public async Task DeleteInterviewAsync_ValidId_DeletesInterview()
    {
        // Arrange
        var createDto = new CreateInterviewDto
        {
            InterviewerId = _testInterviewerId,
            CandidateName = "John Doe",
            CandidateEmail = "john.doe@example.com",
            RequiredTechnologies = new List<string> { "C#" },
            ExperienceLevel = ExperienceLevel.Mid,
            ScheduledAt = DateTime.UtcNow.AddDays(1)
        };

        var createdInterview = await _service.CreateInterviewAsync(createDto, _testHRId);

        // Act
        var result = await _service.DeleteInterviewAsync(createdInterview.Id, _testHRId);

        // Assert
        Assert.True(result);

        // Verify deletion
        var deletedInterview = await _service.GetInterviewByIdAsync(createdInterview.Id);
        Assert.Null(deletedInterview);
    }

    [Fact]
    public async Task CancelInterviewAsync_ValidId_CancelsInterview()
    {
        // Arrange
        var createDto = new CreateInterviewDto
        {
            InterviewerId = _testInterviewerId,
            CandidateName = "John Doe",
            CandidateEmail = "john.doe@example.com",
            RequiredTechnologies = new List<string> { "C#" },
            ExperienceLevel = ExperienceLevel.Mid,
            ScheduledAt = DateTime.UtcNow.AddDays(1)
        };

        var createdInterview = await _service.CreateInterviewAsync(createDto, _testHRId);

        // Act
        var result = await _service.CancelInterviewAsync(createdInterview.Id, _testHRId, "Test cancellation");

        // Assert
        Assert.True(result);

        // Verify status change
        var cancelledInterview = await _service.GetInterviewByIdAsync(createdInterview.Id);
        Assert.NotNull(cancelledInterview);
        Assert.Equal(InterviewStatus.Cancelled, cancelledInterview.Status);
    }

    [Fact]
    public async Task GetInterviewsByHRAsync_ValidHRId_ReturnsInterviews()
    {
        // Arrange
        var createDto = new CreateInterviewDto
        {
            InterviewerId = _testInterviewerId,
            CandidateName = "John Doe",
            CandidateEmail = "john.doe@example.com",
            RequiredTechnologies = new List<string> { "C#" },
            ExperienceLevel = ExperienceLevel.Mid,
            ScheduledAt = DateTime.UtcNow.AddDays(1)
        };

        await _service.CreateInterviewAsync(createDto, _testHRId);

        // Act
        var result = await _service.GetInterviewsByHRAsync(_testHRId);

        // Assert
        Assert.NotEmpty(result);
        Assert.All(result, interview => Assert.Equal("John Doe", interview.CandidateName));
    }

    [Fact]
    public async Task GetInterviewsByInterviewerAsync_ValidInterviewerId_ReturnsInterviews()
    {
        // Arrange
        var createDto = new CreateInterviewDto
        {
            InterviewerId = _testInterviewerId,
            CandidateName = "John Doe",
            CandidateEmail = "john.doe@example.com",
            RequiredTechnologies = new List<string> { "C#" },
            ExperienceLevel = ExperienceLevel.Mid,
            ScheduledAt = DateTime.UtcNow.AddDays(1)
        };

        await _service.CreateInterviewAsync(createDto, _testHRId);

        // Act
        var result = await _service.GetInterviewsByInterviewerAsync(_testInterviewerId);

        // Assert
        Assert.NotEmpty(result);
        Assert.All(result, interview => Assert.Equal("John Doe", interview.CandidateName));
    }

    [Fact]
    public async Task StartInterviewAsync_ValidId_StartsInterview()
    {
        // Arrange
        var createDto = new CreateInterviewDto
        {
            InterviewerId = _testInterviewerId,
            CandidateName = "John Doe",
            CandidateEmail = "john.doe@example.com",
            RequiredTechnologies = new List<string> { "C#" },
            ExperienceLevel = ExperienceLevel.Mid,
            ScheduledAt = DateTime.UtcNow.AddDays(1)
        };

        var createdInterview = await _service.CreateInterviewAsync(createDto, _testHRId);

        // Act
        var result = await _service.StartInterviewAsync(createdInterview.Id, _testInterviewerId);

        // Assert
        Assert.True(result);

        // Verify status change
        var startedInterview = await _service.GetInterviewByIdAsync(createdInterview.Id);
        Assert.NotNull(startedInterview);
        Assert.Equal(InterviewStatus.InProgress, startedInterview.Status);
    }

    [Fact]
    public async Task CompleteInterviewAsync_ValidId_CompletesInterview()
    {
        // Arrange
        var createDto = new CreateInterviewDto
        {
            InterviewerId = _testInterviewerId,
            CandidateName = "John Doe",
            CandidateEmail = "john.doe@example.com",
            RequiredTechnologies = new List<string> { "C#" },
            ExperienceLevel = ExperienceLevel.Mid,
            ScheduledAt = DateTime.UtcNow.AddDays(1)
        };

        var createdInterview = await _service.CreateInterviewAsync(createDto, _testHRId);
        await _service.StartInterviewAsync(createdInterview.Id, _testInterviewerId);

        // Act
        var result = await _service.CompleteInterviewAsync(createdInterview.Id, _testInterviewerId);

        // Assert
        Assert.True(result);

        // Verify status change
        var completedInterview = await _service.GetInterviewByIdAsync(createdInterview.Id);
        Assert.NotNull(completedInterview);
        Assert.Equal(InterviewStatus.Completed, completedInterview.Status);
    }

    [Fact]
    public async Task UploadResumeAsync_ValidData_UploadsResume()
    {
        // Arrange
        var createDto = new CreateInterviewDto
        {
            InterviewerId = _testInterviewerId,
            CandidateName = "John Doe",
            CandidateEmail = "john.doe@example.com",
            RequiredTechnologies = new List<string> { "C#" },
            ExperienceLevel = ExperienceLevel.Mid,
            ScheduledAt = DateTime.UtcNow.AddDays(1)
        };

        var createdInterview = await _service.CreateInterviewAsync(createDto, _testHRId);

        var resumeDto = new ResumeUploadDto
        {
            FileName = "resume.pdf",
            ContentType = "application/pdf",
            Content = System.Text.Encoding.UTF8.GetBytes("Sample resume content")
        };

        // Act
        var result = await _service.UploadResumeAsync(createdInterview.Id, resumeDto, _testHRId);

        // Assert
        Assert.NotNull(result);
        Assert.Contains("resume.pdf", result);
    }

    [Fact]
    public async Task GetResumeAsync_ValidId_ReturnsResumeContent()
    {
        // Arrange
        var createDto = new CreateInterviewDto
        {
            InterviewerId = _testInterviewerId,
            CandidateName = "John Doe",
            CandidateEmail = "john.doe@example.com",
            RequiredTechnologies = new List<string> { "C#" },
            ExperienceLevel = ExperienceLevel.Mid,
            ScheduledAt = DateTime.UtcNow.AddDays(1)
        };

        var createdInterview = await _service.CreateInterviewAsync(createDto, _testHRId);

        var resumeContent = System.Text.Encoding.UTF8.GetBytes("Sample resume content");
        var resumeDto = new ResumeUploadDto
        {
            FileName = "resume.pdf",
            ContentType = "application/pdf",
            Content = resumeContent
        };

        await _service.UploadResumeAsync(createdInterview.Id, resumeDto, _testHRId);

        // Act
        var result = await _service.GetResumeAsync(createdInterview.Id, _testHRId);

        // Assert
        Assert.NotNull(result);
        Assert.Equal(resumeContent, result);
    }

    [Fact]
    public async Task CanUserAccessInterviewAsync_HRAccessingOwnInterview_ReturnsTrue()
    {
        // Arrange
        var createDto = new CreateInterviewDto
        {
            InterviewerId = _testInterviewerId,
            CandidateName = "John Doe",
            CandidateEmail = "john.doe@example.com",
            RequiredTechnologies = new List<string> { "C#" },
            ExperienceLevel = ExperienceLevel.Mid,
            ScheduledAt = DateTime.UtcNow.AddDays(1)
        };

        var createdInterview = await _service.CreateInterviewAsync(createDto, _testHRId);

        // Act
        var result = await _service.CanUserAccessInterviewAsync(createdInterview.Id, _testHRId, UserRole.HR);

        // Assert
        Assert.True(result);
    }

    [Fact]
    public async Task CanUserAccessInterviewAsync_InterviewerAccessingAssignedInterview_ReturnsTrue()
    {
        // Arrange
        var createDto = new CreateInterviewDto
        {
            InterviewerId = _testInterviewerId,
            CandidateName = "John Doe",
            CandidateEmail = "john.doe@example.com",
            RequiredTechnologies = new List<string> { "C#" },
            ExperienceLevel = ExperienceLevel.Mid,
            ScheduledAt = DateTime.UtcNow.AddDays(1)
        };

        var createdInterview = await _service.CreateInterviewAsync(createDto, _testHRId);

        // Act
        var result = await _service.CanUserAccessInterviewAsync(createdInterview.Id, _testInterviewerId, UserRole.Interviewer);

        // Assert
        Assert.True(result);
    }

    [Fact]
    public async Task CanUserAccessInterviewAsync_SuperAdminAccessingAnyInterview_ReturnsTrue()
    {
        // Arrange
        var createDto = new CreateInterviewDto
        {
            InterviewerId = _testInterviewerId,
            CandidateName = "John Doe",
            CandidateEmail = "john.doe@example.com",
            RequiredTechnologies = new List<string> { "C#" },
            ExperienceLevel = ExperienceLevel.Mid,
            ScheduledAt = DateTime.UtcNow.AddDays(1)
        };

        var createdInterview = await _service.CreateInterviewAsync(createDto, _testHRId);

        // Act
        var result = await _service.CanUserAccessInterviewAsync(createdInterview.Id, _testSuperAdminId, UserRole.SuperAdmin);

        // Assert
        Assert.True(result);
    }

    [Fact]
    public async Task GetMeetingLinkAsync_ValidId_ReturnsMeetingLink()
    {
        // Arrange
        var createDto = new CreateInterviewDto
        {
            InterviewerId = _testInterviewerId,
            CandidateName = "John Doe",
            CandidateEmail = "john.doe@example.com",
            RequiredTechnologies = new List<string> { "C#" },
            ExperienceLevel = ExperienceLevel.Mid,
            ScheduledAt = DateTime.UtcNow.AddDays(1)
        };

        var createdInterview = await _service.CreateInterviewAsync(createDto, _testHRId);

        // Act
        var result = await _service.GetMeetingLinkAsync(createdInterview.Id, _testHRId);

        // Assert
        Assert.NotNull(result);
        Assert.StartsWith("https://interview.app/meeting/", result);
    }

    public void Dispose()
    {
        _context.Dispose();
    }
}