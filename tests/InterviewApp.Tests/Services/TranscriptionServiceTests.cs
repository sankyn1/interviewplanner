using InterviewApp.Core.DTOs;
using InterviewApp.Infrastructure.Services;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Logging;
using Moq;
using System.Net;
using Xunit;

namespace InterviewApp.Tests.Services;

public class TranscriptionServiceTests
{
    private readonly Mock<IConfiguration> _mockConfiguration;
    private readonly Mock<ILogger<TranscriptionService>> _mockLogger;
    private readonly Mock<HttpClient> _mockHttpClient;
    private readonly TranscriptionService _transcriptionService;

    public TranscriptionServiceTests()
    {
        _mockConfiguration = new Mock<IConfiguration>();
        _mockLogger = new Mock<ILogger<TranscriptionService>>();
        _mockHttpClient = new Mock<HttpClient>();

        // Setup configuration
        _mockConfiguration.Setup(x => x["Transcription:DefaultLanguage"]).Returns("en-US");

        _transcriptionService = new TranscriptionService(
            _mockConfiguration.Object,
            _mockLogger.Object,
            _mockHttpClient.Object);
    }

    [Fact]
    public async Task StartRealTimeTranscriptionAsync_ShouldCreateTranscriptionStream_WhenValidInput()
    {
        // Arrange
        var sessionId = Guid.NewGuid();

        // Act
        var result = await _transcriptionService.StartRealTimeTranscriptionAsync(sessionId);

        // Assert
        Assert.NotNull(result);
        Assert.Equal(sessionId, result.SessionId);
        Assert.Equal(TranscriptionStatus.Active, result.Status);
        Assert.Equal("en-US", result.Language);
        Assert.Empty(result.Chunks);
        Assert.True(result.StartedAt <= DateTime.UtcNow);
    }

    [Fact]
    public async Task StartRealTimeTranscriptionAsync_ShouldUseCustomSettings_WhenProvided()
    {
        // Arrange
        var sessionId = Guid.NewGuid();
        var settings = new TranscriptionSettings
        {
            Language = "es-ES",
            EnableSpeakerIdentification = true,
            EnablePunctuation = true,
            ConfidenceThreshold = 0.8
        };

        // Act
        var result = await _transcriptionService.StartRealTimeTranscriptionAsync(sessionId, settings);

        // Assert
        Assert.NotNull(result);
        Assert.Equal(sessionId, result.SessionId);
        Assert.Equal("es-ES", result.Language);
        Assert.Equal(TranscriptionStatus.Active, result.Status);
    }

    [Fact]
    public async Task StartRealTimeTranscriptionAsync_ShouldThrowException_WhenSessionAlreadyExists()
    {
        // Arrange
        var sessionId = Guid.NewGuid();

        // Act & Assert
        await _transcriptionService.StartRealTimeTranscriptionAsync(sessionId);
        
        var exception = await Assert.ThrowsAsync<InvalidOperationException>(
            () => _transcriptionService.StartRealTimeTranscriptionAsync(sessionId));
        
        Assert.Contains("already active", exception.Message);
    }

    [Fact]
    public async Task ProcessAudioChunkAsync_ShouldReturnTranscriptionChunk_WhenValidAudio()
    {
        // Arrange
        var sessionId = Guid.NewGuid();
        var audioData = new byte[] { 1, 2, 3, 4, 5, 6, 7, 8 };

        await _transcriptionService.StartRealTimeTranscriptionAsync(sessionId);

        // Act
        var result = await _transcriptionService.ProcessAudioChunkAsync(sessionId, audioData);

        // Assert
        Assert.NotNull(result);
        Assert.Equal(sessionId, result.SessionId);
        Assert.NotEmpty(result.Text);
        Assert.True(result.Confidence > 0);
        Assert.Equal(0, result.SequenceNumber);
        Assert.True(result.Timestamp <= DateTime.UtcNow);
    }

    [Fact]
    public async Task ProcessAudioChunkAsync_ShouldThrowException_WhenNoActiveTranscription()
    {
        // Arrange
        var sessionId = Guid.NewGuid();
        var audioData = new byte[] { 1, 2, 3, 4 };

        // Act & Assert
        var exception = await Assert.ThrowsAsync<InvalidOperationException>(
            () => _transcriptionService.ProcessAudioChunkAsync(sessionId, audioData));
        
        Assert.Contains("No active transcription found", exception.Message);
    }

    [Fact]
    public async Task ProcessAudioChunkAsync_ShouldIncrementSequenceNumber_WhenMultipleChunks()
    {
        // Arrange
        var sessionId = Guid.NewGuid();
        var audioData1 = new byte[] { 1, 2, 3, 4 };
        var audioData2 = new byte[] { 5, 6, 7, 8 };

        await _transcriptionService.StartRealTimeTranscriptionAsync(sessionId);

        // Act
        var result1 = await _transcriptionService.ProcessAudioChunkAsync(sessionId, audioData1);
        var result2 = await _transcriptionService.ProcessAudioChunkAsync(sessionId, audioData2);

        // Assert
        Assert.Equal(0, result1.SequenceNumber);
        Assert.Equal(1, result2.SequenceNumber);
    }

    [Fact]
    public async Task GetFinalTranscriptionAsync_ShouldReturnCombinedText_WhenChunksExist()
    {
        // Arrange
        var sessionId = Guid.NewGuid();
        var audioData1 = new byte[] { 1, 2, 3, 4, 5, 6, 7, 8, 9, 10 }; // 10 bytes - should be final
        var audioData2 = new byte[] { 5, 6, 7, 8, 9, 10, 11, 12, 13, 14 }; // 10 bytes - should be final

        await _transcriptionService.StartRealTimeTranscriptionAsync(sessionId);
        await _transcriptionService.ProcessAudioChunkAsync(sessionId, audioData1);
        await _transcriptionService.ProcessAudioChunkAsync(sessionId, audioData2);

        // Act
        var result = await _transcriptionService.GetFinalTranscriptionAsync(sessionId);

        // Assert
        Assert.NotNull(result);
        Assert.NotEmpty(result);
        Assert.Contains(".", result); // Should have punctuation
    }

    [Fact]
    public async Task GetFinalTranscriptionAsync_ShouldReturnEmptyString_WhenNoChunks()
    {
        // Arrange
        var sessionId = Guid.NewGuid();

        // Act
        var result = await _transcriptionService.GetFinalTranscriptionAsync(sessionId);

        // Assert
        Assert.Equal(string.Empty, result);
    }

    [Fact]
    public async Task GetTranscriptionResultAsync_ShouldReturnCompleteResult_WhenTranscriptionExists()
    {
        // Arrange
        var sessionId = Guid.NewGuid();
        var audioData = new byte[] { 1, 2, 3, 4, 5, 6, 7, 8, 9, 10 }; // 10 bytes - should be final

        await _transcriptionService.StartRealTimeTranscriptionAsync(sessionId);
        await _transcriptionService.ProcessAudioChunkAsync(sessionId, audioData);

        // Act
        var result = await _transcriptionService.GetTranscriptionResultAsync(sessionId);

        // Assert
        Assert.NotNull(result);
        Assert.Equal(sessionId, result.SessionId);
        Assert.NotEmpty(result.FinalTranscription);
        Assert.NotEmpty(result.Chunks);
        Assert.Equal(TranscriptionStatus.Completed, result.Status);
        Assert.True(result.AverageConfidence > 0);
        Assert.True(result.StartedAt <= result.CompletedAt);
    }

    [Fact]
    public async Task GetTranscriptionResultAsync_ShouldThrowException_WhenNoTranscriptionData()
    {
        // Arrange
        var sessionId = Guid.NewGuid();

        // Act & Assert
        var exception = await Assert.ThrowsAsync<InvalidOperationException>(
            () => _transcriptionService.GetTranscriptionResultAsync(sessionId));
        
        Assert.Contains("No transcription data found", exception.Message);
    }

    [Fact]
    public async Task StopTranscriptionAsync_ShouldUpdateStatus_WhenTranscriptionActive()
    {
        // Arrange
        var sessionId = Guid.NewGuid();

        await _transcriptionService.StartRealTimeTranscriptionAsync(sessionId);

        // Act
        await _transcriptionService.StopTranscriptionAsync(sessionId);

        // Assert
        var isActive = await _transcriptionService.IsTranscriptionActiveAsync(sessionId);
        Assert.False(isActive);
    }

    [Fact]
    public async Task StopTranscriptionAsync_ShouldNotThrow_WhenNoActiveTranscription()
    {
        // Arrange
        var sessionId = Guid.NewGuid();

        // Act & Assert - Should not throw
        await _transcriptionService.StopTranscriptionAsync(sessionId);
    }

    [Fact]
    public async Task IsTranscriptionActiveAsync_ShouldReturnTrue_WhenTranscriptionActive()
    {
        // Arrange
        var sessionId = Guid.NewGuid();

        await _transcriptionService.StartRealTimeTranscriptionAsync(sessionId);

        // Act
        var result = await _transcriptionService.IsTranscriptionActiveAsync(sessionId);

        // Assert
        Assert.True(result);
    }

    [Fact]
    public async Task IsTranscriptionActiveAsync_ShouldReturnFalse_WhenNoTranscription()
    {
        // Arrange
        var sessionId = Guid.NewGuid();

        // Act
        var result = await _transcriptionService.IsTranscriptionActiveAsync(sessionId);

        // Assert
        Assert.False(result);
    }

    [Fact]
    public async Task IsTranscriptionActiveAsync_ShouldReturnFalse_AfterStopping()
    {
        // Arrange
        var sessionId = Guid.NewGuid();

        await _transcriptionService.StartRealTimeTranscriptionAsync(sessionId);
        await _transcriptionService.StopTranscriptionAsync(sessionId);

        // Act
        var result = await _transcriptionService.IsTranscriptionActiveAsync(sessionId);

        // Assert
        Assert.False(result);
    }

    [Theory]
    [InlineData("en-US")]
    [InlineData("es-ES")]
    [InlineData("fr-FR")]
    public async Task StartRealTimeTranscriptionAsync_ShouldSupportDifferentLanguages(string language)
    {
        // Arrange
        var sessionId = Guid.NewGuid();
        var settings = new TranscriptionSettings { Language = language };

        // Act
        var result = await _transcriptionService.StartRealTimeTranscriptionAsync(sessionId, settings);

        // Assert
        Assert.Equal(language, result.Language);
    }

    [Fact]
    public async Task ProcessAudioChunkAsync_ShouldHandleLargeAudioData()
    {
        // Arrange
        var sessionId = Guid.NewGuid();
        var largeAudioData = new byte[10000]; // 10KB of audio data
        new Random().NextBytes(largeAudioData);

        await _transcriptionService.StartRealTimeTranscriptionAsync(sessionId);

        // Act
        var result = await _transcriptionService.ProcessAudioChunkAsync(sessionId, largeAudioData);

        // Assert
        Assert.NotNull(result);
        Assert.True(result.IsFinal); // Large chunks should be marked as final
        Assert.NotEmpty(result.Text);
    }
}