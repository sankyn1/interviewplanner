using Microsoft.AspNetCore.SignalR;
using Microsoft.AspNetCore.Authorization;
using System.Security.Claims;
using InterviewApp.Core.Entities;

namespace InterviewApp.API.Hubs;

[Authorize]
public class InterviewHub : Hub
{
    private readonly ILogger<InterviewHub> _logger;

    public InterviewHub(ILogger<InterviewHub> logger)
    {
        _logger = logger;
    }

    /// <summary>
    /// Join an interview room
    /// </summary>
    /// <param name="interviewId">The interview ID to join</param>
    /// <param name="participantType">Type of participant (interviewer, candidate, hr)</param>
    public async Task JoinInterview(string interviewId, string participantType)
    {
        try
        {
            var userId = Context.UserIdentifier;
            var groupName = $"interview_{interviewId}";
            
            await Groups.AddToGroupAsync(Context.ConnectionId, groupName);
            
            _logger.LogInformation("User {UserId} joined interview {InterviewId} as {ParticipantType}", 
                userId, interviewId, participantType);

            // Notify other participants about the new participant
            await Clients.OthersInGroup(groupName).SendAsync("ParticipantJoined", new
            {
                UserId = userId,
                ParticipantType = participantType,
                ConnectionId = Context.ConnectionId,
                JoinedAt = DateTime.UtcNow
            });

            // Send current participants list to the new participant
            await Clients.Caller.SendAsync("JoinedInterview", new
            {
                InterviewId = interviewId,
                Message = "Successfully joined the interview room"
            });
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error joining interview {InterviewId}", interviewId);
            await Clients.Caller.SendAsync("Error", "Failed to join interview room");
        }
    }

    /// <summary>
    /// Leave an interview room
    /// </summary>
    /// <param name="interviewId">The interview ID to leave</param>
    public async Task LeaveInterview(string interviewId)
    {
        try
        {
            var userId = Context.UserIdentifier;
            var groupName = $"interview_{interviewId}";
            
            await Groups.RemoveFromGroupAsync(Context.ConnectionId, groupName);
            
            _logger.LogInformation("User {UserId} left interview {InterviewId}", userId, interviewId);

            // Notify other participants about the participant leaving
            await Clients.OthersInGroup(groupName).SendAsync("ParticipantLeft", new
            {
                UserId = userId,
                ConnectionId = Context.ConnectionId,
                LeftAt = DateTime.UtcNow
            });
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error leaving interview {InterviewId}", interviewId);
        }
    }

    /// <summary>
    /// Send a message to all participants in an interview
    /// </summary>
    /// <param name="interviewId">The interview ID</param>
    /// <param name="message">The message to send</param>
    /// <param name="messageType">Type of message (chat, system, etc.)</param>
    public async Task SendMessage(string interviewId, string message, string messageType = "chat")
    {
        try
        {
            var userId = Context.UserIdentifier;
            var userName = Context.User?.FindFirst(ClaimTypes.Name)?.Value ?? "Unknown";
            var groupName = $"interview_{interviewId}";

            await Clients.Group(groupName).SendAsync("ReceiveMessage", new
            {
                UserId = userId,
                UserName = userName,
                Message = message,
                MessageType = messageType,
                Timestamp = DateTime.UtcNow
            });

            _logger.LogInformation("Message sent in interview {InterviewId} by user {UserId}", interviewId, userId);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error sending message in interview {InterviewId}", interviewId);
            await Clients.Caller.SendAsync("Error", "Failed to send message");
        }
    }

    /// <summary>
    /// Update transcription in real-time
    /// </summary>
    /// <param name="interviewId">The interview ID</param>
    /// <param name="transcriptionChunk">The transcription chunk</param>
    /// <param name="isPartial">Whether this is a partial or final transcription</param>
    public async Task UpdateTranscription(string interviewId, string transcriptionChunk, bool isPartial = true)
    {
        try
        {
            var groupName = $"interview_{interviewId}";

            await Clients.Group(groupName).SendAsync("TranscriptionUpdate", new
            {
                InterviewId = interviewId,
                TranscriptionChunk = transcriptionChunk,
                IsPartial = isPartial,
                Timestamp = DateTime.UtcNow
            });

            _logger.LogDebug("Transcription updated for interview {InterviewId}, partial: {IsPartial}", 
                interviewId, isPartial);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error updating transcription for interview {InterviewId}", interviewId);
        }
    }

    /// <summary>
    /// Broadcast AI-generated questions to interview participants
    /// </summary>
    /// <param name="interviewId">The interview ID</param>
    /// <param name="questions">The AI-generated questions</param>
    /// <param name="context">Context information for the questions</param>
    public async Task BroadcastAIQuestions(string interviewId, object questions, string context = "")
    {
        try
        {
            var userId = Context.UserIdentifier;
            var groupName = $"interview_{interviewId}";

            // Only send to interviewers and HRs, not candidates
            await Clients.Group(groupName).SendAsync("AIQuestionsGenerated", new
            {
                InterviewId = interviewId,
                Questions = questions,
                Context = context,
                GeneratedBy = userId,
                Timestamp = DateTime.UtcNow
            });

            _logger.LogInformation("AI questions broadcasted for interview {InterviewId} by user {UserId}", 
                interviewId, userId);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error broadcasting AI questions for interview {InterviewId}", interviewId);
            await Clients.Caller.SendAsync("Error", "Failed to broadcast AI questions");
        }
    }

    /// <summary>
    /// Update recording status
    /// </summary>
    /// <param name="interviewId">The interview ID</param>
    /// <param name="isRecording">Whether recording is active</param>
    /// <param name="recordingStatus">Additional recording status information</param>
    public async Task UpdateRecordingStatus(string interviewId, bool isRecording, string recordingStatus = "")
    {
        try
        {
            var userId = Context.UserIdentifier;
            var groupName = $"interview_{interviewId}";

            await Clients.Group(groupName).SendAsync("RecordingStatusUpdate", new
            {
                InterviewId = interviewId,
                IsRecording = isRecording,
                Status = recordingStatus,
                UpdatedBy = userId,
                Timestamp = DateTime.UtcNow
            });

            _logger.LogInformation("Recording status updated for interview {InterviewId}: {IsRecording}", 
                interviewId, isRecording);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error updating recording status for interview {InterviewId}", interviewId);
            await Clients.Caller.SendAsync("Error", "Failed to update recording status");
        }
    }

    /// <summary>
    /// Send interview status updates
    /// </summary>
    /// <param name="interviewId">The interview ID</param>
    /// <param name="status">The new interview status</param>
    /// <param name="message">Optional status message</param>
    public async Task UpdateInterviewStatus(string interviewId, string status, string message = "")
    {
        try
        {
            var userId = Context.UserIdentifier;
            var groupName = $"interview_{interviewId}";

            await Clients.Group(groupName).SendAsync("InterviewStatusUpdate", new
            {
                InterviewId = interviewId,
                Status = status,
                Message = message,
                UpdatedBy = userId,
                Timestamp = DateTime.UtcNow
            });

            _logger.LogInformation("Interview status updated for {InterviewId}: {Status}", interviewId, status);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error updating interview status for {InterviewId}", interviewId);
            await Clients.Caller.SendAsync("Error", "Failed to update interview status");
        }
    }

    /// <summary>
    /// Handle WebRTC signaling for video calls
    /// </summary>
    /// <param name="interviewId">The interview ID</param>
    /// <param name="signal">The WebRTC signal data</param>
    /// <param name="targetConnectionId">Target connection ID for the signal</param>
    public async Task SendWebRTCSignal(string interviewId, object signal, string? targetConnectionId = null)
    {
        try
        {
            var groupName = $"interview_{interviewId}";

            if (!string.IsNullOrEmpty(targetConnectionId))
            {
                // Send to specific connection
                await Clients.Client(targetConnectionId).SendAsync("WebRTCSignal", new
                {
                    InterviewId = interviewId,
                    Signal = signal,
                    FromConnectionId = Context.ConnectionId,
                    Timestamp = DateTime.UtcNow
                });
            }
            else
            {
                // Broadcast to all other participants
                await Clients.OthersInGroup(groupName).SendAsync("WebRTCSignal", new
                {
                    InterviewId = interviewId,
                    Signal = signal,
                    FromConnectionId = Context.ConnectionId,
                    Timestamp = DateTime.UtcNow
                });
            }

            _logger.LogDebug("WebRTC signal sent for interview {InterviewId}", interviewId);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error sending WebRTC signal for interview {InterviewId}", interviewId);
            await Clients.Caller.SendAsync("Error", "Failed to send WebRTC signal");
        }
    }

    /// <summary>
    /// Handle connection events
    /// </summary>
    public override async Task OnConnectedAsync()
    {
        var userId = Context.UserIdentifier;
        var userRole = Context.User?.FindFirst(ClaimTypes.Role)?.Value;
        
        _logger.LogInformation("User {UserId} with role {UserRole} connected to SignalR", userId, userRole);
        
        await base.OnConnectedAsync();
    }

    /// <summary>
    /// Handle disconnection events
    /// </summary>
    /// <param name="exception">Exception that caused disconnection, if any</param>
    public override async Task OnDisconnectedAsync(Exception? exception)
    {
        var userId = Context.UserIdentifier;
        
        if (exception != null)
        {
            _logger.LogWarning(exception, "User {UserId} disconnected with exception", userId);
        }
        else
        {
            _logger.LogInformation("User {UserId} disconnected normally", userId);
        }
        
        await base.OnDisconnectedAsync(exception);
    }
}