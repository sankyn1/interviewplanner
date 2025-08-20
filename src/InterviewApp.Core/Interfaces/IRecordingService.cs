using InterviewApp.Core.DTOs;

namespace InterviewApp.Core.Interfaces;

public interface IRecordingService
{
    Task<RecordingSession> InitializeRecordingAsync(Guid sessionId, List<string> participants);
    Task<RecordingConsentResponse> RequestConsentAsync(Guid sessionId, RecordingConsentRequest consentRequest);
    Task<RecordingSession> StartRecordingAsync(Guid sessionId, List<string> participants);
    Task<RecordingResult> StopRecordingAsync(Guid sessionId);
    Task<string> GetRecordingUrlAsync(Guid sessionId);
    Task<string> GetSecureRecordingUrlAsync(Guid sessionId, TimeSpan expiration);
    Task DeleteRecordingAsync(Guid sessionId);
    Task<bool> IsRecordingActiveAsync(Guid sessionId);
    Task ProcessRecordingChunkAsync(Guid sessionId, RecordingChunk chunk);
}