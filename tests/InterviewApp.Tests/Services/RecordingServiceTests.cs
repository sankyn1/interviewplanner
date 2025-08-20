using InterviewApp.Core.DTOs;
using InterviewApp.Core.Interfaces;
using InterviewApp.Infrastructure.Services;
using Microsoft.Extensions.Logging;
using Moq;
using Xunit;

namespace InterviewApp.Tests.Services;

public class RecordingServiceTests
{
    private readonly Mock<IFileStorageService> _mockFileStorageService;
    private readonly Mock<ILogger<RecordingService>> _mockLogger;
    private readonly RecordingService _recordingService;

    public RecordingServiceTests()
    {
        _mockFileStorageService = new Mock<IFileStorageService>();
        _mockLogger = new Mock<ILogger<RecordingService>>();
        _recordingService = new RecordingService(_mockFileStorageService.Object, _mockLogger.Object);
    }

    [Fact]
    public async Task InitializeRecordingAsync_ShouldCreateRecordingSession_WhenValidInput()
    {
        // Arrange
        var sessionId = Guid.NewGuid();
        var participants = new List<string> { "participant1", "participant2" };

        // Act
        var result = await _recordingService.InitializeRecordingAsync(sessionId, participants);

        // Assert
        Assert.NotNull(result);
        Assert.Equal(sessionId, result.SessionId);
        Assert.Equal(participants, result.Participants);
        Assert.Equal(RecordingStatus.AwaitingConsent, result.Status);
        Assert.True(result.ScreenRecordingEnabled);
        Assert.True(result.AudioRecordingEnabled);
        Assert.True(result.VideoRecordingEnabled);
        Assert.NotEmpty(result.RecordingId);
    }

    [Fact]
    public async Task InitializeRecordingAsync_ShouldThrowException_WhenSessionAlreadyExists()
    {
        // Arrange
        var sessionId = Guid.NewGuid();
        var participants = new List<string> { "participant1" };

        // Act & Assert
        await _recordingService.InitializeRecordingAsync(sessionId, participants);
        
        var exception = await Assert.ThrowsAsync<InvalidOperationException>(
            () => _recordingService.InitializeRecordingAsync(sessionId, participants));
        
        Assert.Contains("already initialized", exception.Message);
    }

    [Fact]
    public async Task RequestConsentAsync_ShouldUpdateParticipantConsent_WhenValidRequest()
    {
        // Arrange
        var sessionId = Guid.NewGuid();
        var participants = new List<string> { "participant1", "participant2" };
        var consentRequest = new RecordingConsentRequest
        {
            SessionId = sessionId,
            ParticipantId = "participant1",
            AudioConsent = true,
            VideoConsent = true,
            ScreenConsent = false,
            ConsentTimestamp = DateTime.UtcNow
        };

        await _recordingService.InitializeRecordingAsync(sessionId, participants);

        // Act
        var result = await _recordingService.RequestConsentAsync(sessionId, consentRequest);

        // Assert
        Assert.NotNull(result);
        Assert.Equal(sessionId, result.SessionId);
        Assert.True(result.CanStartRecording);
        Assert.False(result.AllConsentsReceived); // Only one participant consented
        Assert.Contains("participant1", result.ParticipantConsents.Keys);
        Assert.True(result.ParticipantConsents["participant1"].AudioConsent);
        Assert.True(result.ParticipantConsents["participant1"].VideoConsent);
        Assert.False(result.ParticipantConsents["participant1"].ScreenConsent);
    }

    [Fact]
    public async Task RequestConsentAsync_ShouldThrowException_WhenSessionNotFound()
    {
        // Arrange
        var sessionId = Guid.NewGuid();
        var consentRequest = new RecordingConsentRequest
        {
            SessionId = sessionId,
            ParticipantId = "participant1",
            AudioConsent = true
        };

        // Act & Assert
        var exception = await Assert.ThrowsAsync<InvalidOperationException>(
            () => _recordingService.RequestConsentAsync(sessionId, consentRequest));
        
        Assert.Contains("No recording session found", exception.Message);
    }

    [Fact]
    public async Task StartRecordingAsync_ShouldStartRecording_WhenConsentProvided()
    {
        // Arrange
        var sessionId = Guid.NewGuid();
        var participants = new List<string> { "participant1" };
        var consentRequest = new RecordingConsentRequest
        {
            SessionId = sessionId,
            ParticipantId = "participant1",
            AudioConsent = true,
            VideoConsent = true,
            ConsentTimestamp = DateTime.UtcNow
        };

        await _recordingService.InitializeRecordingAsync(sessionId, participants);
        await _recordingService.RequestConsentAsync(sessionId, consentRequest);

        // Act
        var result = await _recordingService.StartRecordingAsync(sessionId, participants);

        // Assert
        Assert.NotNull(result);
        Assert.Equal(sessionId, result.SessionId);
        Assert.Equal(RecordingStatus.Recording, result.Status);
        Assert.True(result.ParticipantConsent["participant1"]);
    }

    [Fact]
    public async Task StartRecordingAsync_ShouldThrowException_WhenNoConsent()
    {
        // Arrange
        var sessionId = Guid.NewGuid();
        var participants = new List<string> { "participant1" };

        await _recordingService.InitializeRecordingAsync(sessionId, participants);

        // Act & Assert
        var exception = await Assert.ThrowsAsync<InvalidOperationException>(
            () => _recordingService.StartRecordingAsync(sessionId, participants));
        
        Assert.Contains("Cannot start recording without participant consent", exception.Message);
    }

    [Fact]
    public async Task StopRecordingAsync_ShouldStopRecordingAndUploadFile_WhenRecordingActive()
    {
        // Arrange
        var sessionId = Guid.NewGuid();
        var participants = new List<string> { "participant1" };
        var expectedUrl = "https://storage.example.com/recording.webm";

        _mockFileStorageService
            .Setup(x => x.UploadFileAsync(It.IsAny<string>(), It.IsAny<byte[]>(), It.IsAny<string>()))
            .ReturnsAsync(expectedUrl);

        await _recordingService.InitializeRecordingAsync(sessionId, participants);
        await _recordingService.RequestConsentAsync(sessionId, new RecordingConsentRequest
        {
            SessionId = sessionId,
            ParticipantId = "participant1",
            AudioConsent = true,
            ConsentTimestamp = DateTime.UtcNow
        });
        await _recordingService.StartRecordingAsync(sessionId, participants);

        // Act
        var result = await _recordingService.StopRecordingAsync(sessionId);

        // Assert
        Assert.NotNull(result);
        Assert.Equal(sessionId, result.SessionId);
        Assert.Equal(expectedUrl, result.RecordingUrl);
        Assert.Equal(RecordingStatus.Completed, result.Status);
        Assert.True(result.Duration > TimeSpan.Zero);

        _mockFileStorageService.Verify(
            x => x.UploadFileAsync(It.IsAny<string>(), It.IsAny<byte[]>(), "video/webm"),
            Times.Once);
    }

    [Fact]
    public async Task StopRecordingAsync_ShouldThrowException_WhenNoActiveRecording()
    {
        // Arrange
        var sessionId = Guid.NewGuid();

        // Act & Assert
        var exception = await Assert.ThrowsAsync<InvalidOperationException>(
            () => _recordingService.StopRecordingAsync(sessionId));
        
        Assert.Contains("No active recording found", exception.Message);
    }

    [Fact]
    public async Task ProcessRecordingChunkAsync_ShouldStoreChunk_WhenRecordingActive()
    {
        // Arrange
        var sessionId = Guid.NewGuid();
        var participants = new List<string> { "participant1" };
        var chunk = new RecordingChunk
        {
            SessionId = sessionId,
            AudioData = new byte[] { 1, 2, 3, 4 },
            VideoData = new byte[] { 5, 6, 7, 8 },
            SequenceNumber = 1,
            ParticipantId = "participant1",
            ChunkType = RecordingChunkType.Combined
        };

        await _recordingService.InitializeRecordingAsync(sessionId, participants);
        await _recordingService.RequestConsentAsync(sessionId, new RecordingConsentRequest
        {
            SessionId = sessionId,
            ParticipantId = "participant1",
            AudioConsent = true,
            ConsentTimestamp = DateTime.UtcNow
        });
        await _recordingService.StartRecordingAsync(sessionId, participants);

        // Act
        await _recordingService.ProcessRecordingChunkAsync(sessionId, chunk);

        // Assert - No exception should be thrown
        Assert.True(await _recordingService.IsRecordingActiveAsync(sessionId));
    }

    [Fact]
    public async Task GetSecureRecordingUrlAsync_ShouldReturnSecureUrl_WhenFileExists()
    {
        // Arrange
        var sessionId = Guid.NewGuid();
        var expiration = TimeSpan.FromHours(1);
        var expectedUrl = "https://storage.example.com/recording.webm?token=abc123";

        _mockFileStorageService
            .Setup(x => x.GetSecureUrlAsync(It.IsAny<string>(), expiration))
            .ReturnsAsync(expectedUrl);

        // Act
        var result = await _recordingService.GetSecureRecordingUrlAsync(sessionId, expiration);

        // Assert
        Assert.Equal(expectedUrl, result);
        _mockFileStorageService.Verify(
            x => x.GetSecureUrlAsync(It.IsAny<string>(), expiration),
            Times.Once);
    }

    [Fact]
    public async Task DeleteRecordingAsync_ShouldDeleteFile_WhenCalled()
    {
        // Arrange
        var sessionId = Guid.NewGuid();

        _mockFileStorageService
            .Setup(x => x.DeleteFileAsync(It.IsAny<string>()))
            .Returns(Task.CompletedTask);

        // Act
        await _recordingService.DeleteRecordingAsync(sessionId);

        // Assert
        _mockFileStorageService.Verify(
            x => x.DeleteFileAsync(It.IsAny<string>()),
            Times.Once);
    }

    [Fact]
    public async Task IsRecordingActiveAsync_ShouldReturnTrue_WhenRecordingActive()
    {
        // Arrange
        var sessionId = Guid.NewGuid();
        var participants = new List<string> { "participant1" };

        await _recordingService.InitializeRecordingAsync(sessionId, participants);

        // Act
        var result = await _recordingService.IsRecordingActiveAsync(sessionId);

        // Assert
        Assert.True(result);
    }

    [Fact]
    public async Task IsRecordingActiveAsync_ShouldReturnFalse_WhenNoRecording()
    {
        // Arrange
        var sessionId = Guid.NewGuid();

        // Act
        var result = await _recordingService.IsRecordingActiveAsync(sessionId);

        // Assert
        Assert.False(result);
    }
}