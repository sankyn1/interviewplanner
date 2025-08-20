using InterviewApp.Core.DTOs;
using InterviewApp.Core.Interfaces;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Logging;
using System.Collections.Concurrent;
using System.Text;
using System.Text.Json;

namespace InterviewApp.Infrastructure.Services;

public class TranscriptionService : ITranscriptionService
{
    private readonly IConfiguration _configuration;
    private readonly ILogger<TranscriptionService> _logger;
    private readonly ConcurrentDictionary<Guid, TranscriptionStream> _activeTranscriptions;
    private readonly ConcurrentDictionary<Guid, List<TranscriptionChunk>> _transcriptionChunks;
    private readonly HttpClient _httpClient;

    public TranscriptionService(
        IConfiguration configuration, 
        ILogger<TranscriptionService> logger,
        HttpClient httpClient)
    {
        _configuration = configuration;
        _logger = logger;
        _httpClient = httpClient;
        _activeTranscriptions = new ConcurrentDictionary<Guid, TranscriptionStream>();
        _transcriptionChunks = new ConcurrentDictionary<Guid, List<TranscriptionChunk>>();
    }

    public async Task<TranscriptionStream> StartRealTimeTranscriptionAsync(Guid sessionId, TranscriptionSettings? settings = null)
    {
        try
        {
            _logger.LogInformation("Starting real-time transcription for session: {SessionId}", sessionId);

            if (_activeTranscriptions.ContainsKey(sessionId))
            {
                throw new InvalidOperationException($"Transcription already active for session: {sessionId}");
            }

            var transcriptionStream = new TranscriptionStream
            {
                SessionId = sessionId,
                StartedAt = DateTime.UtcNow,
                Status = TranscriptionStatus.Starting,
                Language = settings?.Language ?? _configuration["Transcription:DefaultLanguage"] ?? "en-US"
            };

            _activeTranscriptions.TryAdd(sessionId, transcriptionStream);
            _transcriptionChunks.TryAdd(sessionId, new List<TranscriptionChunk>());

            // Initialize transcription service (Azure Speech Services, OpenAI Whisper, etc.)
            await InitializeTranscriptionServiceAsync(sessionId);

            transcriptionStream.Status = TranscriptionStatus.Active;
            _logger.LogInformation("Real-time transcription started successfully for session: {SessionId}", sessionId);

            return transcriptionStream;
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error starting real-time transcription for session: {SessionId}", sessionId);
            throw;
        }
    }

    public async Task<TranscriptionChunk> ProcessAudioChunkAsync(Guid sessionId, byte[] audioData)
    {
        try
        {
            if (!_activeTranscriptions.TryGetValue(sessionId, out var transcriptionStream))
            {
                throw new InvalidOperationException($"No active transcription found for session: {sessionId}");
            }

            // Process audio chunk through speech-to-text service
            var transcriptionResult = await ProcessAudioWithSpeechServiceAsync(audioData, transcriptionStream.Language);

            var chunk = new TranscriptionChunk
            {
                SessionId = sessionId,
                Text = transcriptionResult.Text,
                Confidence = transcriptionResult.Confidence,
                Timestamp = DateTime.UtcNow,
                StartTime = transcriptionResult.StartTime,
                EndTime = transcriptionResult.EndTime,
                SpeakerId = transcriptionResult.SpeakerId,
                IsFinal = transcriptionResult.IsFinal,
                SequenceNumber = GetNextSequenceNumber(sessionId)
            };

            // Store chunk
            if (_transcriptionChunks.TryGetValue(sessionId, out var chunks))
            {
                chunks.Add(chunk);
            }

            // Update transcription stream
            transcriptionStream.Chunks.Add(chunk);

            _logger.LogDebug("Processed audio chunk for session: {SessionId}, Text: {Text}", 
                sessionId, chunk.Text);

            return chunk;
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error processing audio chunk for session: {SessionId}", sessionId);
            throw;
        }
    }

    public async Task<string> GetFinalTranscriptionAsync(Guid sessionId)
    {
        try
        {
            _logger.LogInformation("Getting final transcription for session: {SessionId}", sessionId);

            if (!_transcriptionChunks.TryGetValue(sessionId, out var chunks))
            {
                return string.Empty;
            }

            // Sort chunks by sequence number and combine final transcriptions
            var finalChunks = chunks
                .Where(c => c.IsFinal)
                .OrderBy(c => c.SequenceNumber)
                .ToList();

            var finalTranscription = new StringBuilder();
            string currentSpeaker = string.Empty;

            foreach (var chunk in finalChunks)
            {
                if (!string.IsNullOrEmpty(chunk.SpeakerId) && chunk.SpeakerId != currentSpeaker)
                {
                    if (finalTranscription.Length > 0)
                    {
                        finalTranscription.AppendLine();
                    }
                    finalTranscription.Append($"[{chunk.SpeakerId}]: ");
                    currentSpeaker = chunk.SpeakerId;
                }

                finalTranscription.Append(chunk.Text);
                
                if (!chunk.Text.EndsWith('.') && !chunk.Text.EndsWith('!') && !chunk.Text.EndsWith('?'))
                {
                    finalTranscription.Append(". ");
                }
                else
                {
                    finalTranscription.Append(" ");
                }
            }

            var result = finalTranscription.ToString().Trim();
            _logger.LogInformation("Final transcription completed for session: {SessionId}, Length: {Length}", 
                sessionId, result.Length);

            return result;
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error getting final transcription for session: {SessionId}", sessionId);
            throw;
        }
    }

    public async Task StopTranscriptionAsync(Guid sessionId)
    {
        try
        {
            _logger.LogInformation("Stopping transcription for session: {SessionId}", sessionId);

            if (_activeTranscriptions.TryGetValue(sessionId, out var transcriptionStream))
            {
                transcriptionStream.Status = TranscriptionStatus.Processing;
                
                // Process any remaining audio chunks
                await FinalizeTranscriptionAsync(sessionId);
                
                transcriptionStream.Status = TranscriptionStatus.Completed;
                
                // Clean up active transcription (keep chunks for final transcription)
                _activeTranscriptions.TryRemove(sessionId, out _);
                
                _logger.LogInformation("Transcription stopped successfully for session: {SessionId}", sessionId);
            }
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error stopping transcription for session: {SessionId}", sessionId);
            
            if (_activeTranscriptions.TryGetValue(sessionId, out var stream))
            {
                stream.Status = TranscriptionStatus.Failed;
            }
            
            throw;
        }
    }

    public async Task<TranscriptionResult> GetTranscriptionResultAsync(Guid sessionId)
    {
        try
        {
            _logger.LogInformation("Getting transcription result for session: {SessionId}", sessionId);

            if (!_transcriptionChunks.TryGetValue(sessionId, out var chunks))
            {
                throw new InvalidOperationException($"No transcription data found for session: {sessionId}");
            }

            var finalTranscription = await GetFinalTranscriptionAsync(sessionId);
            var finalChunks = chunks.Where(c => c.IsFinal).OrderBy(c => c.SequenceNumber).ToList();
            
            var result = new TranscriptionResult
            {
                SessionId = sessionId,
                FinalTranscription = finalTranscription,
                Chunks = finalChunks,
                StartedAt = finalChunks.FirstOrDefault()?.Timestamp ?? DateTime.UtcNow,
                CompletedAt = finalChunks.LastOrDefault()?.Timestamp ?? DateTime.UtcNow,
                Status = TranscriptionStatus.Completed,
                AverageConfidence = finalChunks.Any() ? finalChunks.Average(c => c.Confidence) : 0.0
            };

            return result;
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error getting transcription result for session: {SessionId}", sessionId);
            throw;
        }
    }

    public async Task<bool> IsTranscriptionActiveAsync(Guid sessionId)
    {
        return await Task.FromResult(_activeTranscriptions.ContainsKey(sessionId));
    }

    private async Task InitializeTranscriptionServiceAsync(Guid sessionId)
    {
        // Initialize connection to speech service (Azure Speech Services, OpenAI Whisper, etc.)
        // This is a placeholder for the actual implementation
        await Task.Delay(100);
        
        _logger.LogDebug("Transcription service initialized for session: {SessionId}", sessionId);
    }

    private async Task<SpeechRecognitionResult> ProcessAudioWithSpeechServiceAsync(byte[] audioData, string language)
    {
        try
        {
            // This is a simplified mock implementation
            // In a real implementation, you would:
            // 1. Send audio data to Azure Speech Services, OpenAI Whisper, or similar
            // 2. Handle real-time streaming recognition
            // 3. Process speaker identification
            // 4. Return structured results

            // Mock transcription result
            var mockText = GenerateMockTranscription(audioData.Length);
            
            return await Task.FromResult(new SpeechRecognitionResult
            {
                Text = mockText,
                Confidence = 0.85 + (new Random().NextDouble() * 0.15), // 0.85-1.0
                StartTime = TimeSpan.Zero,
                EndTime = TimeSpan.FromSeconds(2),
                SpeakerId = "Speaker1",
                IsFinal = audioData.Length >= 8 // Mock: chunks with 8 or more bytes are considered final
            });
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error processing audio with speech service");
            throw;
        }
    }

    private string GenerateMockTranscription(int audioDataLength)
    {
        // Mock transcription based on audio data length
        var mockPhrases = new[]
        {
            "Thank you for the question.",
            "I think the best approach would be to",
            "In my experience with this technology",
            "Let me walk you through the solution",
            "The key consideration here is",
            "I would implement this by",
            "From a performance perspective",
            "The main challenge would be"
        };

        var random = new Random(audioDataLength);
        return mockPhrases[random.Next(mockPhrases.Length)];
    }

    private int GetNextSequenceNumber(Guid sessionId)
    {
        if (_transcriptionChunks.TryGetValue(sessionId, out var chunks))
        {
            return chunks.Count;
        }
        return 0;
    }

    private async Task FinalizeTranscriptionAsync(Guid sessionId)
    {
        // Process any remaining audio chunks and finalize transcription
        // This would typically involve:
        // 1. Flushing any buffered audio data
        // 2. Processing final chunks
        // 3. Performing post-processing (punctuation, capitalization, etc.)
        
        await Task.Delay(100);
        _logger.LogDebug("Transcription finalized for session: {SessionId}", sessionId);
    }
}

// Helper classes for speech recognition
public class SpeechRecognitionResult
{
    public string Text { get; set; } = string.Empty;
    public double Confidence { get; set; }
    public TimeSpan StartTime { get; set; }
    public TimeSpan EndTime { get; set; }
    public string SpeakerId { get; set; } = string.Empty;
    public bool IsFinal { get; set; }
}