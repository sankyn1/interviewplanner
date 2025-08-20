using InterviewApp.Core.DTOs;
using InterviewApp.Core.Interfaces;
using Microsoft.Extensions.Logging;
using System.Collections.Concurrent;

namespace InterviewApp.Infrastructure.Services;

public class RecordingService : IRecordingService
{
    private readonly IFileStorageService _fileStorageService;
    private readonly ILogger<RecordingService> _logger;
    private readonly ConcurrentDictionary<Guid, RecordingSession> _activeRecordings;
    private readonly ConcurrentDictionary<Guid, List<RecordingChunk>> _recordingChunks;
    private readonly ConcurrentDictionary<Guid, Dictionary<string, ParticipantConsent>> _participantConsents;

    public RecordingService(IFileStorageService fileStorageService, ILogger<RecordingService> logger)
    {
        _fileStorageService = fileStorageService;
        _logger = logger;
        _activeRecordings = new ConcurrentDictionary<Guid, RecordingSession>();
        _recordingChunks = new ConcurrentDictionary<Guid, List<RecordingChunk>>();
        _participantConsents = new ConcurrentDictionary<Guid, Dictionary<string, ParticipantConsent>>();
    }

    public async Task<RecordingSession> InitializeRecordingAsync(Guid sessionId, List<string> participants)
    {
        try
        {
            _logger.LogInformation("Initializing recording for session: {SessionId}", sessionId);

            if (_activeRecordings.ContainsKey(sessionId))
            {
                throw new InvalidOperationException($"Recording already initialized for session: {sessionId}");
            }

            var recordingSession = new RecordingSession
            {
                SessionId = sessionId,
                Participants = participants,
                StartedAt = DateTime.UtcNow,
                Status = RecordingStatus.AwaitingConsent,
                RecordingId = Guid.NewGuid().ToString(),
                ScreenRecordingEnabled = true,
                AudioRecordingEnabled = true,
                VideoRecordingEnabled = true
            };

            // Initialize participant consent tracking
            var consents = new Dictionary<string, ParticipantConsent>();
            foreach (var participant in participants)
            {
                consents[participant] = new ParticipantConsent
                {
                    ParticipantId = participant,
                    AudioConsent = false,
                    VideoConsent = false,
                    ScreenConsent = false
                };
            }

            _activeRecordings.TryAdd(sessionId, recordingSession);
            _recordingChunks.TryAdd(sessionId, new List<RecordingChunk>());
            _participantConsents.TryAdd(sessionId, consents);

            _logger.LogInformation("Recording initialized successfully for session: {SessionId}", sessionId);
            return recordingSession;
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error initializing recording for session: {SessionId}", sessionId);
            throw;
        }
    }

    public async Task<RecordingConsentResponse> RequestConsentAsync(Guid sessionId, RecordingConsentRequest consentRequest)
    {
        try
        {
            _logger.LogInformation("Processing consent request for session: {SessionId}, participant: {ParticipantId}", 
                sessionId, consentRequest.ParticipantId);

            if (!_participantConsents.TryGetValue(sessionId, out var consents))
            {
                throw new InvalidOperationException($"No recording session found for session: {sessionId}");
            }

            // Update participant consent
            consents[consentRequest.ParticipantId] = new ParticipantConsent
            {
                ParticipantId = consentRequest.ParticipantId,
                AudioConsent = consentRequest.AudioConsent,
                VideoConsent = consentRequest.VideoConsent,
                ScreenConsent = consentRequest.ScreenConsent,
                ConsentTimestamp = consentRequest.ConsentTimestamp
            };

            // Check if all participants have provided consent
            var allConsentsReceived = consents.Values.All(c => 
                c.AudioConsent || c.VideoConsent || c.ScreenConsent);

            var canStartRecording = consents.Values.Any(c => 
                c.AudioConsent || c.VideoConsent || c.ScreenConsent);

            var response = new RecordingConsentResponse
            {
                SessionId = sessionId,
                ParticipantConsents = consents,
                AllConsentsReceived = allConsentsReceived,
                CanStartRecording = canStartRecording
            };

            _logger.LogInformation("Consent processed for session: {SessionId}, can start recording: {CanStart}", 
                sessionId, canStartRecording);

            return await Task.FromResult(response);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error processing consent request for session: {SessionId}", sessionId);
            throw;
        }
    }

    public async Task<RecordingSession> StartRecordingAsync(Guid sessionId, List<string> participants)
    {
        try
        {
            _logger.LogInformation("Starting recording for session: {SessionId}", sessionId);

            if (!_activeRecordings.TryGetValue(sessionId, out var recordingSession))
            {
                throw new InvalidOperationException($"No recording session initialized for session: {sessionId}");
            }

            if (recordingSession.Status != RecordingStatus.AwaitingConsent)
            {
                throw new InvalidOperationException($"Recording session is not in correct state for starting: {recordingSession.Status}");
            }

            // Check if we have sufficient consent to start recording
            if (!_participantConsents.TryGetValue(sessionId, out var consents))
            {
                throw new InvalidOperationException($"No consent information found for session: {sessionId}");
            }

            var hasAnyConsent = consents.Values.Any(c => c.AudioConsent || c.VideoConsent || c.ScreenConsent);
            if (!hasAnyConsent)
            {
                throw new InvalidOperationException("Cannot start recording without participant consent");
            }

            // Update recording session with consent information
            recordingSession.ParticipantConsent = consents.ToDictionary(
                kvp => kvp.Key, 
                kvp => kvp.Value.AudioConsent || kvp.Value.VideoConsent || kvp.Value.ScreenConsent
            );

            recordingSession.Status = RecordingStatus.Starting;
            recordingSession.StartedAt = DateTime.UtcNow;

            // Simulate recording initialization
            await Task.Delay(100);
            
            recordingSession.Status = RecordingStatus.Recording;
            _logger.LogInformation("Recording started successfully for session: {SessionId}", sessionId);

            return recordingSession;
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error starting recording for session: {SessionId}", sessionId);
            throw;
        }
    }

    public async Task<RecordingResult> StopRecordingAsync(Guid sessionId)
    {
        try
        {
            _logger.LogInformation("Stopping recording for session: {SessionId}", sessionId);

            if (!_activeRecordings.TryGetValue(sessionId, out var recordingSession))
            {
                throw new InvalidOperationException($"No active recording found for session: {sessionId}");
            }

            recordingSession.Status = RecordingStatus.Stopping;

            // Get all recording chunks
            var chunks = _recordingChunks.GetValueOrDefault(sessionId, new List<RecordingChunk>());
            
            // Simulate processing and combining chunks
            var combinedRecording = await CombineRecordingChunksAsync(chunks);
            
            // Generate filename
            var fileName = $"recording_{sessionId}_{DateTime.UtcNow:yyyyMMdd_HHmmss}.webm";
            
            // Upload to storage
            var recordingUrl = await _fileStorageService.UploadFileAsync(
                fileName, 
                combinedRecording, 
                "video/webm"
            );

            var endTime = DateTime.UtcNow;
            var result = new RecordingResult
            {
                SessionId = sessionId,
                RecordingUrl = recordingUrl,
                StartedAt = recordingSession.StartedAt,
                EndedAt = endTime,
                Duration = endTime - recordingSession.StartedAt,
                FileSizeBytes = combinedRecording.Length,
                Status = RecordingStatus.Completed
            };

            // Clean up
            _activeRecordings.TryRemove(sessionId, out _);
            _recordingChunks.TryRemove(sessionId, out _);

            _logger.LogInformation("Recording stopped and saved successfully for session: {SessionId}", sessionId);
            return result;
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error stopping recording for session: {SessionId}", sessionId);
            
            // Update status to failed
            if (_activeRecordings.TryGetValue(sessionId, out var session))
            {
                session.Status = RecordingStatus.Failed;
            }
            
            throw;
        }
    }

    public async Task<string> GetRecordingUrlAsync(Guid sessionId)
    {
        try
        {
            var fileName = await GetRecordingFileNameAsync(sessionId);
            
            if (string.IsNullOrEmpty(fileName))
            {
                throw new FileNotFoundException($"Recording not found for session: {sessionId}");
            }

            if (!await _fileStorageService.FileExistsAsync(fileName))
            {
                throw new FileNotFoundException($"Recording file not found: {fileName}");
            }

            // Return permanent URL (for internal use)
            return fileName;
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error getting recording URL for session: {SessionId}", sessionId);
            throw;
        }
    }

    public async Task<string> GetSecureRecordingUrlAsync(Guid sessionId, TimeSpan expiration)
    {
        try
        {
            var fileName = await GetRecordingFileNameAsync(sessionId);
            
            if (string.IsNullOrEmpty(fileName))
            {
                throw new FileNotFoundException($"Recording not found for session: {sessionId}");
            }

            return await _fileStorageService.GetSecureUrlAsync(fileName, expiration);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error getting secure recording URL for session: {SessionId}", sessionId);
            throw;
        }
    }

    public async Task DeleteRecordingAsync(Guid sessionId)
    {
        try
        {
            _logger.LogInformation("Deleting recording for session: {SessionId}", sessionId);

            var fileName = await GetRecordingFileNameAsync(sessionId);
            
            if (!string.IsNullOrEmpty(fileName))
            {
                await _fileStorageService.DeleteFileAsync(fileName);
                _logger.LogInformation("Recording deleted successfully for session: {SessionId}", sessionId);
            }
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error deleting recording for session: {SessionId}", sessionId);
            throw;
        }
    }

    public async Task<bool> IsRecordingActiveAsync(Guid sessionId)
    {
        return await Task.FromResult(_activeRecordings.ContainsKey(sessionId));
    }

    public async Task ProcessRecordingChunkAsync(Guid sessionId, RecordingChunk chunk)
    {
        try
        {
            if (!_activeRecordings.ContainsKey(sessionId))
            {
                _logger.LogWarning("Received recording chunk for inactive session: {SessionId}", sessionId);
                return;
            }

            if (_recordingChunks.TryGetValue(sessionId, out var chunks))
            {
                chunks.Add(chunk);
                _logger.LogDebug("Added recording chunk {SequenceNumber} for session: {SessionId}", 
                    chunk.SequenceNumber, sessionId);
            }

            await Task.CompletedTask;
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error processing recording chunk for session: {SessionId}", sessionId);
        }
    }

    private async Task<byte[]> CombineRecordingChunksAsync(List<RecordingChunk> chunks)
    {
        try
        {
            // Sort chunks by sequence number
            var sortedChunks = chunks.OrderBy(c => c.SequenceNumber).ToList();
            
            // Combine all audio and video data
            var combinedData = new List<byte>();
            
            foreach (var chunk in sortedChunks)
            {
                combinedData.AddRange(chunk.AudioData);
                combinedData.AddRange(chunk.VideoData);
            }

            // In a real implementation, you would use FFmpeg or similar to properly combine the chunks
            // For now, we'll just concatenate the raw data
            return await Task.FromResult(combinedData.ToArray());
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error combining recording chunks");
            throw;
        }
    }

    private async Task<string> GetRecordingFileNameAsync(Guid sessionId)
    {
        // In a real implementation, this would query the database to get the filename
        // For now, we'll use a pattern-based approach
        var pattern = $"recording_{sessionId}_";
        
        // This is a simplified approach - in production, you'd store the filename in the database
        return await Task.FromResult($"{pattern}*.webm");
    }
}