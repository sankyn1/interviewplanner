namespace InterviewApp.Core.DTOs;

/// <summary>
/// DTO for participant information in SignalR communication
/// </summary>
public class ParticipantDto
{
    public string UserId { get; set; } = string.Empty;
    public string UserName { get; set; } = string.Empty;
    public string ParticipantType { get; set; } = string.Empty; // interviewer, candidate, hr
    public string ConnectionId { get; set; } = string.Empty;
    public DateTime JoinedAt { get; set; }
    public bool IsActive { get; set; } = true;
}

/// <summary>
/// DTO for chat messages in interview rooms
/// </summary>
public class InterviewMessageDto
{
    public string UserId { get; set; } = string.Empty;
    public string UserName { get; set; } = string.Empty;
    public string Message { get; set; } = string.Empty;
    public string MessageType { get; set; } = "chat"; // chat, system, notification
    public DateTime Timestamp { get; set; } = DateTime.UtcNow;
}

/// <summary>
/// DTO for real-time transcription updates
/// </summary>
public class TranscriptionUpdateDto
{
    public string InterviewId { get; set; } = string.Empty;
    public string TranscriptionChunk { get; set; } = string.Empty;
    public bool IsPartial { get; set; } = true;
    public string SpeakerId { get; set; } = string.Empty; // interviewer, candidate
    public DateTime Timestamp { get; set; } = DateTime.UtcNow;
    public double Confidence { get; set; } = 0.0;
}

/// <summary>
/// DTO for AI-generated questions broadcast
/// </summary>
public class AIQuestionsBroadcastDto
{
    public string InterviewId { get; set; } = string.Empty;
    public List<AIGeneratedQuestionDto> Questions { get; set; } = new();
    public string Context { get; set; } = string.Empty;
    public string GeneratedBy { get; set; } = string.Empty;
    public DateTime Timestamp { get; set; } = DateTime.UtcNow;
    public string AIProvider { get; set; } = string.Empty;
}

/// <summary>
/// DTO for individual AI-generated questions
/// </summary>
public class AIGeneratedQuestionDto
{
    public string Id { get; set; } = Guid.NewGuid().ToString();
    public string QuestionText { get; set; } = string.Empty;
    public string Technology { get; set; } = string.Empty;
    public string Difficulty { get; set; } = string.Empty;
    public string Type { get; set; } = string.Empty; // technical, behavioral, coding
    public string? SampleAnswer { get; set; }
    public List<string> FollowUpQuestions { get; set; } = new();
    public Dictionary<string, object> Metadata { get; set; } = new();
}

/// <summary>
/// DTO for recording status updates
/// </summary>
public class RecordingStatusDto
{
    public string InterviewId { get; set; } = string.Empty;
    public bool IsRecording { get; set; }
    public string Status { get; set; } = string.Empty; // starting, active, paused, stopped, error
    public string UpdatedBy { get; set; } = string.Empty;
    public DateTime Timestamp { get; set; } = DateTime.UtcNow;
    public string? RecordingUrl { get; set; }
    public long? FileSizeBytes { get; set; }
    public TimeSpan? Duration { get; set; }
}

/// <summary>
/// DTO for interview status updates
/// </summary>
public class InterviewStatusUpdateDto
{
    public string InterviewId { get; set; } = string.Empty;
    public string Status { get; set; } = string.Empty; // scheduled, in_progress, completed, cancelled
    public string Message { get; set; } = string.Empty;
    public string UpdatedBy { get; set; } = string.Empty;
    public DateTime Timestamp { get; set; } = DateTime.UtcNow;
    public Dictionary<string, object> AdditionalData { get; set; } = new();
}

/// <summary>
/// DTO for WebRTC signaling
/// </summary>
public class WebRTCSignalDto
{
    public string InterviewId { get; set; } = string.Empty;
    public string Type { get; set; } = string.Empty; // offer, answer, ice-candidate
    public object Signal { get; set; } = new();
    public string FromConnectionId { get; set; } = string.Empty;
    public string? ToConnectionId { get; set; }
    public DateTime Timestamp { get; set; } = DateTime.UtcNow;
}

/// <summary>
/// DTO for interview room state
/// </summary>
public class InterviewRoomStateDto
{
    public string InterviewId { get; set; } = string.Empty;
    public List<ParticipantDto> Participants { get; set; } = new();
    public bool IsRecording { get; set; }
    public string InterviewStatus { get; set; } = string.Empty;
    public DateTime? StartedAt { get; set; }
    public DateTime? EndedAt { get; set; }
    public bool TranscriptionEnabled { get; set; }
    public Dictionary<string, object> Settings { get; set; } = new();
}

/// <summary>
/// DTO for error messages in SignalR communication
/// </summary>
public class SignalRErrorDto
{
    public string ErrorCode { get; set; } = string.Empty;
    public string Message { get; set; } = string.Empty;
    public string? Details { get; set; }
    public DateTime Timestamp { get; set; } = DateTime.UtcNow;
    public string? RequestId { get; set; }
}