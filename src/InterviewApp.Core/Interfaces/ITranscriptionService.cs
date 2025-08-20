using InterviewApp.Core.DTOs;

namespace InterviewApp.Core.Interfaces;

public interface ITranscriptionService
{
    Task<TranscriptionStream> StartRealTimeTranscriptionAsync(Guid sessionId, TranscriptionSettings? settings = null);
    Task<TranscriptionChunk> ProcessAudioChunkAsync(Guid sessionId, byte[] audioData);
    Task<string> GetFinalTranscriptionAsync(Guid sessionId);
    Task<TranscriptionResult> GetTranscriptionResultAsync(Guid sessionId);
    Task StopTranscriptionAsync(Guid sessionId);
    Task<bool> IsTranscriptionActiveAsync(Guid sessionId);
}