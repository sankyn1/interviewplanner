using InterviewApp.Core.DTOs;
using InterviewApp.Core.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace InterviewApp.API.Controllers;

[ApiController]
[Route("api/[controller]")]
[Authorize]
public class RecordingController : ControllerBase
{
    private readonly IRecordingService _recordingService;
    private readonly ITranscriptionService _transcriptionService;
    private readonly ILogger<RecordingController> _logger;

    public RecordingController(
        IRecordingService recordingService,
        ITranscriptionService transcriptionService,
        ILogger<RecordingController> logger)
    {
        _recordingService = recordingService;
        _transcriptionService = transcriptionService;
        _logger = logger;
    }

    [HttpPost("{sessionId}/initialize")]
    public async Task<ActionResult<RecordingSession>> InitializeRecording(
        Guid sessionId, 
        [FromBody] StartRecordingRequest request)
    {
        try
        {
            var result = await _recordingService.InitializeRecordingAsync(sessionId, request.Participants);
            return Ok(result);
        }
        catch (InvalidOperationException ex)
        {
            return BadRequest(new { error = ex.Message });
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error initializing recording for session: {SessionId}", sessionId);
            return StatusCode(500, new { error = "Internal server error" });
        }
    }

    [HttpPost("{sessionId}/consent")]
    public async Task<ActionResult<RecordingConsentResponse>> RequestConsent(
        Guid sessionId,
        [FromBody] RecordingConsentRequest request)
    {
        try
        {
            request.SessionId = sessionId;
            var result = await _recordingService.RequestConsentAsync(sessionId, request);
            return Ok(result);
        }
        catch (InvalidOperationException ex)
        {
            return BadRequest(new { error = ex.Message });
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error processing consent for session: {SessionId}", sessionId);
            return StatusCode(500, new { error = "Internal server error" });
        }
    }

    [HttpPost("{sessionId}/start")]
    public async Task<ActionResult<RecordingSession>> StartRecording(
        Guid sessionId, 
        [FromBody] StartRecordingRequest request)
    {
        try
        {
            var result = await _recordingService.StartRecordingAsync(sessionId, request.Participants);
            return Ok(result);
        }
        catch (InvalidOperationException ex)
        {
            return BadRequest(new { error = ex.Message });
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error starting recording for session: {SessionId}", sessionId);
            return StatusCode(500, new { error = "Internal server error" });
        }
    }

    [HttpPost("{sessionId}/stop")]
    public async Task<ActionResult<RecordingResult>> StopRecording(Guid sessionId)
    {
        try
        {
            var result = await _recordingService.StopRecordingAsync(sessionId);
            return Ok(result);
        }
        catch (InvalidOperationException ex)
        {
            return BadRequest(new { error = ex.Message });
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error stopping recording for session: {SessionId}", sessionId);
            return StatusCode(500, new { error = "Internal server error" });
        }
    }

    [HttpGet("{sessionId}/url")]
    public async Task<ActionResult<string>> GetRecordingUrl(Guid sessionId, [FromQuery] int? expirationHours = 24)
    {
        try
        {
            var expiration = TimeSpan.FromHours(expirationHours ?? 24);
            var url = await _recordingService.GetSecureRecordingUrlAsync(sessionId, expiration);
            return Ok(new { url });
        }
        catch (FileNotFoundException ex)
        {
            return NotFound(new { error = ex.Message });
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error getting recording URL for session: {SessionId}", sessionId);
            return StatusCode(500, new { error = "Internal server error" });
        }
    }

    [HttpDelete("{sessionId}")]
    public async Task<ActionResult> DeleteRecording(Guid sessionId)
    {
        try
        {
            await _recordingService.DeleteRecordingAsync(sessionId);
            return NoContent();
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error deleting recording for session: {SessionId}", sessionId);
            return StatusCode(500, new { error = "Internal server error" });
        }
    }

    [HttpGet("{sessionId}/status")]
    public async Task<ActionResult> GetRecordingStatus(Guid sessionId)
    {
        try
        {
            var isActive = await _recordingService.IsRecordingActiveAsync(sessionId);
            return Ok(new { sessionId, isActive });
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error getting recording status for session: {SessionId}", sessionId);
            return StatusCode(500, new { error = "Internal server error" });
        }
    }

    [HttpPost("{sessionId}/transcription/start")]
    public async Task<ActionResult<TranscriptionStream>> StartTranscription(Guid sessionId)
    {
        try
        {
            var result = await _transcriptionService.StartRealTimeTranscriptionAsync(sessionId);
            return Ok(result);
        }
        catch (InvalidOperationException ex)
        {
            return BadRequest(new { error = ex.Message });
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error starting transcription for session: {SessionId}", sessionId);
            return StatusCode(500, new { error = "Internal server error" });
        }
    }

    [HttpPost("{sessionId}/transcription/chunk")]
    public async Task<ActionResult<TranscriptionChunk>> ProcessAudioChunk(
        Guid sessionId, 
        [FromBody] AudioChunkRequest request)
    {
        try
        {
            var audioData = Convert.FromBase64String(request.AudioData);
            var result = await _transcriptionService.ProcessAudioChunkAsync(sessionId, audioData);
            return Ok(result);
        }
        catch (InvalidOperationException ex)
        {
            return BadRequest(new { error = ex.Message });
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error processing audio chunk for session: {SessionId}", sessionId);
            return StatusCode(500, new { error = "Internal server error" });
        }
    }

    [HttpPost("{sessionId}/transcription/stop")]
    public async Task<ActionResult> StopTranscription(Guid sessionId)
    {
        try
        {
            await _transcriptionService.StopTranscriptionAsync(sessionId);
            return NoContent();
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error stopping transcription for session: {SessionId}", sessionId);
            return StatusCode(500, new { error = "Internal server error" });
        }
    }

    [HttpGet("{sessionId}/transcription")]
    public async Task<ActionResult<string>> GetFinalTranscription(Guid sessionId)
    {
        try
        {
            var transcription = await _transcriptionService.GetFinalTranscriptionAsync(sessionId);
            return Ok(new { transcription });
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error getting final transcription for session: {SessionId}", sessionId);
            return StatusCode(500, new { error = "Internal server error" });
        }
    }

    [HttpGet("{sessionId}/transcription/result")]
    public async Task<ActionResult<TranscriptionResult>> GetTranscriptionResult(Guid sessionId)
    {
        try
        {
            var result = await _transcriptionService.GetTranscriptionResultAsync(sessionId);
            return Ok(result);
        }
        catch (InvalidOperationException ex)
        {
            return NotFound(new { error = ex.Message });
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error getting transcription result for session: {SessionId}", sessionId);
            return StatusCode(500, new { error = "Internal server error" });
        }
    }

    [HttpGet("{sessionId}/transcription/status")]
    public async Task<ActionResult> GetTranscriptionStatus(Guid sessionId)
    {
        try
        {
            var isActive = await _transcriptionService.IsTranscriptionActiveAsync(sessionId);
            return Ok(new { sessionId, isActive });
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error getting transcription status for session: {SessionId}", sessionId);
            return StatusCode(500, new { error = "Internal server error" });
        }
    }
}

public class StartRecordingRequest
{
    public List<string> Participants { get; set; } = new();
}

public class AudioChunkRequest
{
    public string AudioData { get; set; } = string.Empty; // Base64 encoded audio data
}