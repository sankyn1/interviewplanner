namespace InterviewApp.Core.DTOs;

public class TranscriptionStream
{
    public Guid SessionId { get; set; }
    public DateTime StartedAt { get; set; }
    public TranscriptionStatus Status { get; set; }
    public string Language { get; set; } = "en-US";
    public List<TranscriptionChunk> Chunks { get; set; } = new();
}

public class TranscriptionChunk
{
    public Guid SessionId { get; set; }
    public string Text { get; set; } = string.Empty;
    public double Confidence { get; set; }
    public DateTime Timestamp { get; set; }
    public TimeSpan StartTime { get; set; }
    public TimeSpan EndTime { get; set; }
    public string SpeakerId { get; set; } = string.Empty;
    public bool IsFinal { get; set; }
    public int SequenceNumber { get; set; }
}

public class TranscriptionResult
{
    public Guid SessionId { get; set; }
    public string FinalTranscription { get; set; } = string.Empty;
    public List<TranscriptionChunk> Chunks { get; set; } = new();
    public DateTime StartedAt { get; set; }
    public DateTime CompletedAt { get; set; }
    public TranscriptionStatus Status { get; set; }
    public double AverageConfidence { get; set; }
}

public class TranscriptionSettings
{
    public string Language { get; set; } = "en-US";
    public bool EnableSpeakerIdentification { get; set; } = true;
    public bool EnablePunctuation { get; set; } = true;
    public bool EnableProfanityFilter { get; set; } = false;
    public double ConfidenceThreshold { get; set; } = 0.7;
}

public enum TranscriptionStatus
{
    Starting,
    Active,
    Processing,
    Completed,
    Failed,
    Cancelled
}