using InterviewApp.Core.DTOs;

namespace InterviewApp.Core.Interfaces;

/// <summary>
/// Service interface for managing interview room SignalR operations
/// </summary>
public interface IInterviewHubService
{
    /// <summary>
    /// Get all participants in an interview room
    /// </summary>
    /// <param name="interviewId">The interview ID</param>
    /// <returns>List of participants</returns>
    Task<List<ParticipantDto>> GetInterviewParticipantsAsync(string interviewId);

    /// <summary>
    /// Add a participant to an interview room
    /// </summary>
    /// <param name="interviewId">The interview ID</param>
    /// <param name="participant">Participant information</param>
    Task AddParticipantAsync(string interviewId, ParticipantDto participant);

    /// <summary>
    /// Remove a participant from an interview room
    /// </summary>
    /// <param name="interviewId">The interview ID</param>
    /// <param name="connectionId">Connection ID of the participant</param>
    Task RemoveParticipantAsync(string interviewId, string connectionId);

    /// <summary>
    /// Get the current state of an interview room
    /// </summary>
    /// <param name="interviewId">The interview ID</param>
    /// <returns>Interview room state</returns>
    Task<InterviewRoomStateDto?> GetInterviewRoomStateAsync(string interviewId);

    /// <summary>
    /// Update interview room state
    /// </summary>
    /// <param name="interviewId">The interview ID</param>
    /// <param name="state">New state information</param>
    Task UpdateInterviewRoomStateAsync(string interviewId, InterviewRoomStateDto state);

    /// <summary>
    /// Send a message to all participants in an interview
    /// </summary>
    /// <param name="interviewId">The interview ID</param>
    /// <param name="message">Message to send</param>
    Task SendMessageToInterviewAsync(string interviewId, InterviewMessageDto message);

    /// <summary>
    /// Send transcription update to interview participants
    /// </summary>
    /// <param name="interviewId">The interview ID</param>
    /// <param name="transcription">Transcription update</param>
    Task SendTranscriptionUpdateAsync(string interviewId, TranscriptionUpdateDto transcription);

    /// <summary>
    /// Broadcast AI questions to interview participants (excluding candidates)
    /// </summary>
    /// <param name="interviewId">The interview ID</param>
    /// <param name="questions">AI-generated questions</param>
    Task BroadcastAIQuestionsAsync(string interviewId, AIQuestionsBroadcastDto questions);

    /// <summary>
    /// Update recording status for interview participants
    /// </summary>
    /// <param name="interviewId">The interview ID</param>
    /// <param name="recordingStatus">Recording status update</param>
    Task UpdateRecordingStatusAsync(string interviewId, RecordingStatusDto recordingStatus);

    /// <summary>
    /// Update interview status for participants
    /// </summary>
    /// <param name="interviewId">The interview ID</param>
    /// <param name="statusUpdate">Status update information</param>
    Task UpdateInterviewStatusAsync(string interviewId, InterviewStatusUpdateDto statusUpdate);

    /// <summary>
    /// Send WebRTC signaling data
    /// </summary>
    /// <param name="signal">WebRTC signal data</param>
    Task SendWebRTCSignalAsync(WebRTCSignalDto signal);

    /// <summary>
    /// Validate if a user can join an interview
    /// </summary>
    /// <param name="interviewId">The interview ID</param>
    /// <param name="userId">The user ID</param>
    /// <param name="userRole">The user role</param>
    /// <returns>True if user can join, false otherwise</returns>
    Task<bool> CanUserJoinInterviewAsync(string interviewId, string userId, string userRole);

    /// <summary>
    /// Clean up interview room data when interview ends
    /// </summary>
    /// <param name="interviewId">The interview ID</param>
    Task CleanupInterviewRoomAsync(string interviewId);
}