namespace InterviewApp.Core.DTOs;

public class RecordingSession
{
    public Guid SessionId { get; set; }
    public List<string> Participants { get; set; } = new();
    public DateTime StartedAt { get; set; }
    public RecordingStatus Status { get; set; }
    public string RecordingId { get; set; } = string.Empty;
    public Dictionary<string, bool> ParticipantConsent { get; set; } = new();
    public bool ScreenRecordingEnabled { get; set; }
    public bool AudioRecordingEnabled { get; set; }
    public bool VideoRecordingEnabled { get; set; }
}

public class RecordingResult
{
    public Guid SessionId { get; set; }
    public string RecordingUrl { get; set; } = string.Empty;
    public DateTime StartedAt { get; set; }
    public DateTime EndedAt { get; set; }
    public TimeSpan Duration { get; set; }
    public long FileSizeBytes { get; set; }
    public RecordingStatus Status { get; set; }
}

public class RecordingChunk
{
    public Guid SessionId { get; set; }
    public byte[] AudioData { get; set; } = Array.Empty<byte>();
    public byte[] VideoData { get; set; } = Array.Empty<byte>();
    public byte[] ScreenData { get; set; } = Array.Empty<byte>();
    public DateTime Timestamp { get; set; }
    public int SequenceNumber { get; set; }
    public string ParticipantId { get; set; } = string.Empty;
    public RecordingChunkType ChunkType { get; set; }
}

public enum RecordingChunkType
{
    Audio,
    Video,
    Screen,
    Combined
}

public class RecordingConsentRequest
{
    public Guid SessionId { get; set; }
    public string ParticipantId { get; set; } = string.Empty;
    public bool AudioConsent { get; set; }
    public bool VideoConsent { get; set; }
    public bool ScreenConsent { get; set; }
    public DateTime ConsentTimestamp { get; set; }
}

public class RecordingConsentResponse
{
    public Guid SessionId { get; set; }
    public Dictionary<string, ParticipantConsent> ParticipantConsents { get; set; } = new();
    public bool AllConsentsReceived { get; set; }
    public bool CanStartRecording { get; set; }
}

public class ParticipantConsent
{
    public string ParticipantId { get; set; } = string.Empty;
    public bool AudioConsent { get; set; }
    public bool VideoConsent { get; set; }
    public bool ScreenConsent { get; set; }
    public DateTime ConsentTimestamp { get; set; }
}

public enum RecordingStatus
{
    AwaitingConsent,
    Starting,
    Recording,
    Stopping,
    Completed,
    Failed,
    Cancelled
}