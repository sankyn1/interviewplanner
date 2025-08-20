using InterviewApp.Core.DTOs;
using InterviewApp.Core.Entities;
using InterviewApp.Infrastructure.Data;
using InterviewApp.Infrastructure.Services;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Caching.Memory;
using Microsoft.Extensions.Logging;
using Moq;

namespace InterviewApp.Tests.Services;

public class InterviewHubServiceTests : IDisposable
{
    private readonly ApplicationDbContext _context;
    private readonly IMemoryCache _cache;
    private readonly Mock<ILogger<InterviewHubService>> _loggerMock;
    private readonly InterviewHubService _service;
    private readonly string _testInterviewId = Guid.NewGuid().ToString();
    private readonly string _testUserId = Guid.NewGuid().ToString();

    public InterviewHubServiceTests()
    {
        var options = new DbContextOptionsBuilder<ApplicationDbContext>()
            .UseInMemoryDatabase(databaseName: Guid.NewGuid().ToString())
            .Options;

        _context = new ApplicationDbContext(options);
        _cache = new MemoryCache(new MemoryCacheOptions());
        _loggerMock = new Mock<ILogger<InterviewHubService>>();
        _service = new InterviewHubService(_context, _cache, _loggerMock.Object);

        SeedTestData();
    }

    [Fact]
    public async Task GetInterviewParticipantsAsync_ReturnsEmptyList_WhenNoParticipants()
    {
        // Act
        var participants = await _service.GetInterviewParticipantsAsync(_testInterviewId);

        // Assert
        Assert.Empty(participants);
    }

    [Fact]
    public async Task AddParticipantAsync_AddsParticipantSuccessfully()
    {
        // Arrange
        var participant = new ParticipantDto
        {
            UserId = _testUserId,
            UserName = "Test User",
            ParticipantType = "interviewer",
            ConnectionId = "test-connection-id",
            JoinedAt = DateTime.UtcNow
        };

        // Act
        await _service.AddParticipantAsync(_testInterviewId, participant);
        var participants = await _service.GetInterviewParticipantsAsync(_testInterviewId);

        // Assert
        Assert.Single(participants);
        Assert.Equal(_testUserId, participants[0].UserId);
        Assert.Equal("interviewer", participants[0].ParticipantType);
    }

    [Fact]
    public async Task RemoveParticipantAsync_RemovesParticipantSuccessfully()
    {
        // Arrange
        var participant = new ParticipantDto
        {
            UserId = _testUserId,
            UserName = "Test User",
            ParticipantType = "interviewer",
            ConnectionId = "test-connection-id",
            JoinedAt = DateTime.UtcNow
        };

        await _service.AddParticipantAsync(_testInterviewId, participant);

        // Act
        await _service.RemoveParticipantAsync(_testInterviewId, "test-connection-id");
        var participants = await _service.GetInterviewParticipantsAsync(_testInterviewId);

        // Assert
        Assert.Empty(participants);
    }

    [Fact]
    public async Task GetInterviewRoomStateAsync_ReturnsDefaultState_WhenInterviewExists()
    {
        // Act
        var roomState = await _service.GetInterviewRoomStateAsync(_testInterviewId);

        // Assert
        Assert.NotNull(roomState);
        Assert.Equal(_testInterviewId, roomState.InterviewId);
        Assert.Equal("Scheduled", roomState.InterviewStatus);
        Assert.False(roomState.IsRecording);
        Assert.True(roomState.TranscriptionEnabled);
    }

    [Fact]
    public async Task UpdateInterviewRoomStateAsync_UpdatesStateSuccessfully()
    {
        // Arrange
        var newState = new InterviewRoomStateDto
        {
            InterviewId = _testInterviewId,
            IsRecording = true,
            InterviewStatus = "InProgress",
            TranscriptionEnabled = true,
            StartedAt = DateTime.UtcNow
        };

        // Act
        await _service.UpdateInterviewRoomStateAsync(_testInterviewId, newState);
        var updatedState = await _service.GetInterviewRoomStateAsync(_testInterviewId);

        // Assert
        Assert.NotNull(updatedState);
        Assert.True(updatedState.IsRecording);
        Assert.Equal("InProgress", updatedState.InterviewStatus);
    }

    [Fact]
    public async Task SendTranscriptionUpdateAsync_UpdatesSessionTranscription_WhenNotPartial()
    {
        // Arrange
        var transcription = new TranscriptionUpdateDto
        {
            InterviewId = _testInterviewId,
            TranscriptionChunk = "Hello, this is a test transcription",
            IsPartial = false,
            SpeakerId = "interviewer",
            Timestamp = DateTime.UtcNow
        };

        // Act
        await _service.SendTranscriptionUpdateAsync(_testInterviewId, transcription);

        // Assert
        var session = await _context.InterviewSessions
            .FirstOrDefaultAsync(s => s.InterviewId.ToString() == _testInterviewId);
        
        Assert.NotNull(session);
        Assert.Contains("Hello, this is a test transcription", session.Transcription);
    }

    [Fact]
    public async Task BroadcastAIQuestionsAsync_StoresQuestionsInSession()
    {
        // Arrange
        var questions = new AIQuestionsBroadcastDto
        {
            InterviewId = _testInterviewId,
            Questions = new List<AIGeneratedQuestionDto>
            {
                new AIGeneratedQuestionDto
                {
                    QuestionText = "What is dependency injection?",
                    Technology = "C#",
                    Difficulty = "Mid"
                }
            },
            Context = "Technical interview",
            GeneratedBy = _testUserId
        };

        // Act
        await _service.BroadcastAIQuestionsAsync(_testInterviewId, questions);

        // Assert
        var session = await _context.InterviewSessions
            .FirstOrDefaultAsync(s => s.InterviewId.ToString() == _testInterviewId);
        
        Assert.NotNull(session);
        Assert.NotEmpty(session.AIGeneratedQuestions);
        Assert.Contains("dependency injection", session.AIGeneratedQuestions);
    }

    [Fact]
    public async Task UpdateRecordingStatusAsync_UpdatesSessionRecordingUrl()
    {
        // Arrange
        var recordingStatus = new RecordingStatusDto
        {
            InterviewId = _testInterviewId,
            IsRecording = true,
            Status = "active",
            RecordingUrl = "https://example.com/recording.mp4",
            UpdatedBy = _testUserId
        };

        // Act
        await _service.UpdateRecordingStatusAsync(_testInterviewId, recordingStatus);

        // Assert
        var session = await _context.InterviewSessions
            .FirstOrDefaultAsync(s => s.InterviewId.ToString() == _testInterviewId);
        
        Assert.NotNull(session);
        Assert.Equal("https://example.com/recording.mp4", session.RecordingUrl);

        var roomState = await _service.GetInterviewRoomStateAsync(_testInterviewId);
        Assert.True(roomState!.IsRecording);
    }

    [Fact]
    public async Task UpdateInterviewStatusAsync_UpdatesInterviewStatus()
    {
        // Arrange
        var statusUpdate = new InterviewStatusUpdateDto
        {
            InterviewId = _testInterviewId,
            Status = "InProgress",
            Message = "Interview started",
            UpdatedBy = _testUserId
        };

        // Act
        await _service.UpdateInterviewStatusAsync(_testInterviewId, statusUpdate);

        // Assert
        var interview = await _context.Interviews
            .FirstOrDefaultAsync(i => i.Id.ToString() == _testInterviewId);
        
        Assert.NotNull(interview);
        Assert.Equal(InterviewStatus.InProgress, interview.Status);
    }

    [Fact]
    public async Task CanUserJoinInterviewAsync_ReturnsFalse_WhenInterviewNotFound()
    {
        // Arrange
        var nonExistentInterviewId = Guid.NewGuid().ToString();

        // Act
        var canJoin = await _service.CanUserJoinInterviewAsync(nonExistentInterviewId, _testUserId, "interviewer");

        // Assert
        Assert.False(canJoin);
    }

    [Fact]
    public async Task CanUserJoinInterviewAsync_ReturnsTrue_WhenUserIsInterviewer()
    {
        // Act
        var canJoin = await _service.CanUserJoinInterviewAsync(_testInterviewId, _testUserId, "interviewer");

        // Assert
        Assert.True(canJoin);
    }

    [Fact]
    public async Task CanUserJoinInterviewAsync_ReturnsTrue_WhenUserIsSuperAdmin()
    {
        // Arrange
        var superAdminId = Guid.NewGuid().ToString();

        // Act
        var canJoin = await _service.CanUserJoinInterviewAsync(_testInterviewId, superAdminId, "superadmin");

        // Assert
        Assert.True(canJoin);
    }

    [Fact]
    public async Task CanUserJoinInterviewAsync_ReturnsFalse_WhenUserIsNotAuthorized()
    {
        // Arrange
        var unauthorizedUserId = Guid.NewGuid().ToString();

        // Act
        var canJoin = await _service.CanUserJoinInterviewAsync(_testInterviewId, unauthorizedUserId, "interviewer");

        // Assert
        Assert.False(canJoin);
    }

    [Fact]
    public async Task CleanupInterviewRoomAsync_CleansUpRoomData()
    {
        // Arrange
        var participant = new ParticipantDto
        {
            UserId = _testUserId,
            UserName = "Test User",
            ParticipantType = "interviewer",
            ConnectionId = "test-connection-id",
            JoinedAt = DateTime.UtcNow
        };

        await _service.AddParticipantAsync(_testInterviewId, participant);
        var roomState = new InterviewRoomStateDto
        {
            InterviewId = _testInterviewId,
            IsRecording = true
        };
        await _service.UpdateInterviewRoomStateAsync(_testInterviewId, roomState);

        // Act
        await _service.CleanupInterviewRoomAsync(_testInterviewId);

        // Assert
        var participants = await _service.GetInterviewParticipantsAsync(_testInterviewId);
        Assert.Empty(participants);

        // Room state should be cleaned from cache
        var cleanedRoomState = await _service.GetInterviewRoomStateAsync(_testInterviewId);
        // Should return default state since cache was cleared
        Assert.NotNull(cleanedRoomState);
    }

    private void SeedTestData()
    {
        var hrId = Guid.NewGuid();
        var interviewerId = Guid.Parse(_testUserId);
        var interviewId = Guid.Parse(_testInterviewId);

        var interview = new Interview
        {
            Id = interviewId,
            HRId = hrId,
            InterviewerId = interviewerId,
            CandidateName = "Test Candidate",
            CandidateEmail = "test@example.com",
            Status = InterviewStatus.Scheduled,
            ScheduledAt = DateTime.UtcNow.AddHours(1),
            CreatedAt = DateTime.UtcNow
        };

        var session = new InterviewSession
        {
            Id = Guid.NewGuid(),
            InterviewId = interviewId,
            StartedAt = DateTime.UtcNow,
            Status = SessionStatus.Active,
            Transcription = "",
            AIGeneratedQuestions = "",
            RecordingUrl = ""
        };

        _context.Interviews.Add(interview);
        _context.InterviewSessions.Add(session);
        _context.SaveChanges();
    }

    public void Dispose()
    {
        _context.Dispose();
        _cache.Dispose();
    }
}