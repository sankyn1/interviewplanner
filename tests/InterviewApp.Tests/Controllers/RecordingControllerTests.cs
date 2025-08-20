using InterviewApp.API.Controllers;
using InterviewApp.Core.DTOs;
using InterviewApp.Core.Interfaces;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.Logging;
using Moq;
using Xunit;

namespace InterviewApp.Tests.Controllers;

public class RecordingControllerTests
{
    private readonly Mock<IRecordingService> _mockRecordingService;
    private readonly Mock<ITranscriptionService> _mockTranscriptionService;
    private readonly Mock<ILogger<RecordingController>> _mockLogger;
    private readonly RecordingController _controller;

    public RecordingControllerTests()
    {
        _mockRecordingService = new Mock<IRecordingService>();
        _mockTranscriptionService = new Mock<ITranscriptionService>();
        _mockLogger = new Mock<ILogger<RecordingController>>();
        
        _controller = new RecordingController(
            _mockRecordingService.Object,
            _mockTranscriptionService.Object,
            _mockLogger.Object);
    }

    [Fact]
    public async Task InitializeRecording_ShouldReturnOk_WhenValidRequest()
    {
        // Arrange
        var sessionId = Guid.NewGuid();
        var request = new StartRecordingRequest
        {
            Participants = new List<string> { "participant1", "participant2" }
        };

        var expectedSession = new RecordingSession
        {
            SessionId = sessionId,
            Participants = request.Participants,
            Status = RecordingStatus.AwaitingConsent,
            StartedAt = DateTime.UtcNow
        };

        _mockRecordingService
            .Setup(x => x.InitializeRecordingAsync(sessionId, request.Participants))
            .ReturnsAsync(expectedSession);

        // Act
        var result = await _controller.InitializeRecording(sessionId, request);

        // Assert
        var okResult = Assert.IsType<OkObjectResult>(result.Result);
        var returnedSession = Assert.IsType<RecordingSession>(okResult.Value);
        Assert.Equal(sessionId, returnedSession.SessionId);
        Assert.Equal(RecordingStatus.AwaitingConsent, returnedSession.Status);
    }

    [Fact]
    public async Task InitializeRecording_ShouldReturnBadRequest_WhenServiceThrowsInvalidOperation()
    {
        // Arrange
        var sessionId = Guid.NewGuid();
        var request = new StartRecordingRequest
        {
            Participants = new List<string> { "participant1" }
        };

        _mockRecordingService
            .Setup(x => x.InitializeRecordingAsync(sessionId, request.Participants))
            .ThrowsAsync(new InvalidOperationException("Recording already initialized"));

        // Act
        var result = await _controller.InitializeRecording(sessionId, request);

        // Assert
        var badRequestResult = Assert.IsType<BadRequestObjectResult>(result.Result);
        var errorResponse = badRequestResult.Value;
        Assert.NotNull(errorResponse);
    }

    [Fact]
    public async Task RequestConsent_ShouldReturnOk_WhenValidRequest()
    {
        // Arrange
        var sessionId = Guid.NewGuid();
        var request = new RecordingConsentRequest
        {
            ParticipantId = "participant1",
            AudioConsent = true,
            VideoConsent = true,
            ScreenConsent = false,
            ConsentTimestamp = DateTime.UtcNow
        };

        var expectedResponse = new RecordingConsentResponse
        {
            SessionId = sessionId,
            CanStartRecording = true,
            AllConsentsReceived = false
        };

        _mockRecordingService
            .Setup(x => x.RequestConsentAsync(sessionId, It.IsAny<RecordingConsentRequest>()))
            .ReturnsAsync(expectedResponse);

        // Act
        var result = await _controller.RequestConsent(sessionId, request);

        // Assert
        var okResult = Assert.IsType<OkObjectResult>(result.Result);
        var returnedResponse = Assert.IsType<RecordingConsentResponse>(okResult.Value);
        Assert.Equal(sessionId, returnedResponse.SessionId);
        Assert.True(returnedResponse.CanStartRecording);
    }

    [Fact]
    public async Task StartRecording_ShouldReturnOk_WhenValidRequest()
    {
        // Arrange
        var sessionId = Guid.NewGuid();
        var request = new StartRecordingRequest
        {
            Participants = new List<string> { "participant1" }
        };

        var expectedSession = new RecordingSession
        {
            SessionId = sessionId,
            Participants = request.Participants,
            Status = RecordingStatus.Recording,
            StartedAt = DateTime.UtcNow
        };

        _mockRecordingService
            .Setup(x => x.StartRecordingAsync(sessionId, request.Participants))
            .ReturnsAsync(expectedSession);

        // Act
        var result = await _controller.StartRecording(sessionId, request);

        // Assert
        var okResult = Assert.IsType<OkObjectResult>(result.Result);
        var returnedSession = Assert.IsType<RecordingSession>(okResult.Value);
        Assert.Equal(sessionId, returnedSession.SessionId);
        Assert.Equal(RecordingStatus.Recording, returnedSession.Status);
    }

    [Fact]
    public async Task StopRecording_ShouldReturnOk_WhenValidRequest()
    {
        // Arrange
        var sessionId = Guid.NewGuid();
        var expectedResult = new RecordingResult
        {
            SessionId = sessionId,
            RecordingUrl = "https://storage.example.com/recording.webm",
            Status = RecordingStatus.Completed,
            StartedAt = DateTime.UtcNow.AddMinutes(-30),
            EndedAt = DateTime.UtcNow,
            Duration = TimeSpan.FromMinutes(30),
            FileSizeBytes = 1024000
        };

        _mockRecordingService
            .Setup(x => x.StopRecordingAsync(sessionId))
            .ReturnsAsync(expectedResult);

        // Act
        var result = await _controller.StopRecording(sessionId);

        // Assert
        var okResult = Assert.IsType<OkObjectResult>(result.Result);
        var returnedResult = Assert.IsType<RecordingResult>(okResult.Value);
        Assert.Equal(sessionId, returnedResult.SessionId);
        Assert.Equal(RecordingStatus.Completed, returnedResult.Status);
        Assert.NotEmpty(returnedResult.RecordingUrl);
    }

    [Fact]
    public async Task GetRecordingUrl_ShouldReturnOk_WhenValidRequest()
    {
        // Arrange
        var sessionId = Guid.NewGuid();
        var expectedUrl = "https://storage.example.com/recording.webm?token=abc123";

        _mockRecordingService
            .Setup(x => x.GetSecureRecordingUrlAsync(sessionId, It.IsAny<TimeSpan>()))
            .ReturnsAsync(expectedUrl);

        // Act
        var result = await _controller.GetRecordingUrl(sessionId, 24);

        // Assert
        var okResult = Assert.IsType<OkObjectResult>(result.Result);
        var response = okResult.Value;
        Assert.NotNull(response);
        
        // Check if the response contains the URL
        var urlProperty = response.GetType().GetProperty("url");
        Assert.NotNull(urlProperty);
        var url = urlProperty.GetValue(response) as string;
        Assert.Equal(expectedUrl, url);
    }

    [Fact]
    public async Task GetRecordingUrl_ShouldReturnNotFound_WhenFileNotFound()
    {
        // Arrange
        var sessionId = Guid.NewGuid();

        _mockRecordingService
            .Setup(x => x.GetSecureRecordingUrlAsync(sessionId, It.IsAny<TimeSpan>()))
            .ThrowsAsync(new FileNotFoundException("Recording not found"));

        // Act
        var result = await _controller.GetRecordingUrl(sessionId);

        // Assert
        var notFoundResult = Assert.IsType<NotFoundObjectResult>(result.Result);
        var errorResponse = notFoundResult.Value;
        Assert.NotNull(errorResponse);
    }

    [Fact]
    public async Task DeleteRecording_ShouldReturnNoContent_WhenValidRequest()
    {
        // Arrange
        var sessionId = Guid.NewGuid();

        _mockRecordingService
            .Setup(x => x.DeleteRecordingAsync(sessionId))
            .Returns(Task.CompletedTask);

        // Act
        var result = await _controller.DeleteRecording(sessionId);

        // Assert
        Assert.IsType<NoContentResult>(result);
        _mockRecordingService.Verify(x => x.DeleteRecordingAsync(sessionId), Times.Once);
    }

    [Fact]
    public async Task GetRecordingStatus_ShouldReturnOk_WhenValidRequest()
    {
        // Arrange
        var sessionId = Guid.NewGuid();
        var isActive = true;

        _mockRecordingService
            .Setup(x => x.IsRecordingActiveAsync(sessionId))
            .ReturnsAsync(isActive);

        // Act
        var result = await _controller.GetRecordingStatus(sessionId);

        // Assert
        var okResult = Assert.IsType<OkObjectResult>(result);
        var response = okResult.Value;
        Assert.NotNull(response);
        
        // Check if the response contains the expected properties
        var sessionIdProperty = response.GetType().GetProperty("sessionId");
        var isActiveProperty = response.GetType().GetProperty("isActive");
        
        Assert.NotNull(sessionIdProperty);
        Assert.NotNull(isActiveProperty);
        Assert.Equal(sessionId, sessionIdProperty.GetValue(response));
        Assert.Equal(isActive, isActiveProperty.GetValue(response));
    }

    [Fact]
    public async Task StartTranscription_ShouldReturnOk_WhenValidRequest()
    {
        // Arrange
        var sessionId = Guid.NewGuid();
        var expectedStream = new TranscriptionStream
        {
            SessionId = sessionId,
            Status = TranscriptionStatus.Active,
            Language = "en-US",
            StartedAt = DateTime.UtcNow
        };

        _mockTranscriptionService
            .Setup(x => x.StartRealTimeTranscriptionAsync(sessionId, null))
            .ReturnsAsync(expectedStream);

        // Act
        var result = await _controller.StartTranscription(sessionId);

        // Assert
        var okResult = Assert.IsType<OkObjectResult>(result.Result);
        var returnedStream = Assert.IsType<TranscriptionStream>(okResult.Value);
        Assert.Equal(sessionId, returnedStream.SessionId);
        Assert.Equal(TranscriptionStatus.Active, returnedStream.Status);
    }

    [Fact]
    public async Task ProcessAudioChunk_ShouldReturnOk_WhenValidRequest()
    {
        // Arrange
        var sessionId = Guid.NewGuid();
        var audioData = Convert.ToBase64String(new byte[] { 1, 2, 3, 4, 5 });
        var request = new AudioChunkRequest { AudioData = audioData };

        var expectedChunk = new TranscriptionChunk
        {
            SessionId = sessionId,
            Text = "Hello world",
            Confidence = 0.95,
            Timestamp = DateTime.UtcNow,
            SequenceNumber = 0
        };

        _mockTranscriptionService
            .Setup(x => x.ProcessAudioChunkAsync(sessionId, It.IsAny<byte[]>()))
            .ReturnsAsync(expectedChunk);

        // Act
        var result = await _controller.ProcessAudioChunk(sessionId, request);

        // Assert
        var okResult = Assert.IsType<OkObjectResult>(result.Result);
        var returnedChunk = Assert.IsType<TranscriptionChunk>(okResult.Value);
        Assert.Equal(sessionId, returnedChunk.SessionId);
        Assert.Equal("Hello world", returnedChunk.Text);
        Assert.Equal(0.95, returnedChunk.Confidence);
    }

    [Fact]
    public async Task StopTranscription_ShouldReturnNoContent_WhenValidRequest()
    {
        // Arrange
        var sessionId = Guid.NewGuid();

        _mockTranscriptionService
            .Setup(x => x.StopTranscriptionAsync(sessionId))
            .Returns(Task.CompletedTask);

        // Act
        var result = await _controller.StopTranscription(sessionId);

        // Assert
        Assert.IsType<NoContentResult>(result);
        _mockTranscriptionService.Verify(x => x.StopTranscriptionAsync(sessionId), Times.Once);
    }

    [Fact]
    public async Task GetFinalTranscription_ShouldReturnOk_WhenValidRequest()
    {
        // Arrange
        var sessionId = Guid.NewGuid();
        var expectedTranscription = "This is the final transcription of the interview.";

        _mockTranscriptionService
            .Setup(x => x.GetFinalTranscriptionAsync(sessionId))
            .ReturnsAsync(expectedTranscription);

        // Act
        var result = await _controller.GetFinalTranscription(sessionId);

        // Assert
        var okResult = Assert.IsType<OkObjectResult>(result.Result);
        var response = okResult.Value;
        Assert.NotNull(response);
        
        var transcriptionProperty = response.GetType().GetProperty("transcription");
        Assert.NotNull(transcriptionProperty);
        var transcription = transcriptionProperty.GetValue(response) as string;
        Assert.Equal(expectedTranscription, transcription);
    }

    [Fact]
    public async Task GetTranscriptionResult_ShouldReturnOk_WhenValidRequest()
    {
        // Arrange
        var sessionId = Guid.NewGuid();
        var expectedResult = new TranscriptionResult
        {
            SessionId = sessionId,
            FinalTranscription = "Complete transcription",
            Status = TranscriptionStatus.Completed,
            AverageConfidence = 0.92,
            StartedAt = DateTime.UtcNow.AddMinutes(-30),
            CompletedAt = DateTime.UtcNow
        };

        _mockTranscriptionService
            .Setup(x => x.GetTranscriptionResultAsync(sessionId))
            .ReturnsAsync(expectedResult);

        // Act
        var result = await _controller.GetTranscriptionResult(sessionId);

        // Assert
        var okResult = Assert.IsType<OkObjectResult>(result.Result);
        var returnedResult = Assert.IsType<TranscriptionResult>(okResult.Value);
        Assert.Equal(sessionId, returnedResult.SessionId);
        Assert.Equal(TranscriptionStatus.Completed, returnedResult.Status);
        Assert.Equal(0.92, returnedResult.AverageConfidence);
    }

    [Fact]
    public async Task GetTranscriptionStatus_ShouldReturnOk_WhenValidRequest()
    {
        // Arrange
        var sessionId = Guid.NewGuid();
        var isActive = true;

        _mockTranscriptionService
            .Setup(x => x.IsTranscriptionActiveAsync(sessionId))
            .ReturnsAsync(isActive);

        // Act
        var result = await _controller.GetTranscriptionStatus(sessionId);

        // Assert
        var okResult = Assert.IsType<OkObjectResult>(result);
        var response = okResult.Value;
        Assert.NotNull(response);
        
        var sessionIdProperty = response.GetType().GetProperty("sessionId");
        var isActiveProperty = response.GetType().GetProperty("isActive");
        
        Assert.NotNull(sessionIdProperty);
        Assert.NotNull(isActiveProperty);
        Assert.Equal(sessionId, sessionIdProperty.GetValue(response));
        Assert.Equal(isActive, isActiveProperty.GetValue(response));
    }
}