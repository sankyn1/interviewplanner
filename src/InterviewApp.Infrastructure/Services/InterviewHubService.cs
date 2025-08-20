using InterviewApp.Core.DTOs;
using InterviewApp.Core.Interfaces;
using InterviewApp.Infrastructure.Data;
using Microsoft.AspNetCore.SignalR;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Caching.Memory;
using Microsoft.Extensions.Logging;
using System.Collections.Concurrent;

namespace InterviewApp.Infrastructure.Services;

/// <summary>
/// Service for managing interview room SignalR operations and state
/// </summary>
public class InterviewHubService : IInterviewHubService
{
    private readonly ApplicationDbContext _context;
    private readonly IMemoryCache _cache;
    private readonly ILogger<InterviewHubService> _logger;
    
    // In-memory storage for active interview rooms and participants
    private static readonly ConcurrentDictionary<string, InterviewRoomStateDto> _interviewRooms = new();
    private static readonly ConcurrentDictionary<string, List<ParticipantDto>> _interviewParticipants = new();

    public InterviewHubService(
        ApplicationDbContext context,
        IMemoryCache cache,
        ILogger<InterviewHubService> logger)
    {
        _context = context;
        _cache = cache;
        _logger = logger;
    }

    public async Task<List<ParticipantDto>> GetInterviewParticipantsAsync(string interviewId)
    {
        try
        {
            _interviewParticipants.TryGetValue(interviewId, out var participants);
            return participants ?? new List<ParticipantDto>();
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error getting participants for interview {InterviewId}", interviewId);
            return new List<ParticipantDto>();
        }
    }

    public async Task AddParticipantAsync(string interviewId, ParticipantDto participant)
    {
        try
        {
            _interviewParticipants.AddOrUpdate(interviewId,
                new List<ParticipantDto> { participant },
                (key, existingParticipants) =>
                {
                    // Remove any existing participant with the same connection ID
                    existingParticipants.RemoveAll(p => p.ConnectionId == participant.ConnectionId);
                    existingParticipants.Add(participant);
                    return existingParticipants;
                });

            _logger.LogInformation("Added participant {UserId} to interview {InterviewId}", 
                participant.UserId, interviewId);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error adding participant to interview {InterviewId}", interviewId);
        }
    }

    public async Task RemoveParticipantAsync(string interviewId, string connectionId)
    {
        try
        {
            if (_interviewParticipants.TryGetValue(interviewId, out var participants))
            {
                var removedParticipant = participants.FirstOrDefault(p => p.ConnectionId == connectionId);
                if (removedParticipant != null)
                {
                    participants.Remove(removedParticipant);
                    _logger.LogInformation("Removed participant {UserId} from interview {InterviewId}", 
                        removedParticipant.UserId, interviewId);
                }

                // Clean up empty participant lists
                if (!participants.Any())
                {
                    _interviewParticipants.TryRemove(interviewId, out _);
                }
            }
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error removing participant from interview {InterviewId}", interviewId);
        }
    }

    public async Task<InterviewRoomStateDto?> GetInterviewRoomStateAsync(string interviewId)
    {
        try
        {
            // Try to get from cache first
            var cacheKey = $"interview_room_state_{interviewId}";
            if (_cache.TryGetValue(cacheKey, out InterviewRoomStateDto? cachedState))
            {
                return cachedState;
            }

            // Get from in-memory storage
            if (_interviewRooms.TryGetValue(interviewId, out var roomState))
            {
                // Update participants from current active participants
                roomState.Participants = await GetInterviewParticipantsAsync(interviewId);
                
                // Cache for 5 minutes
                _cache.Set(cacheKey, roomState, TimeSpan.FromMinutes(5));
                return roomState;
            }

            // Create default state if not found
            var interview = await _context.Interviews
                .Include(i => i.Session)
                .FirstOrDefaultAsync(i => i.Id.ToString() == interviewId);

            if (interview != null)
            {
                var defaultState = new InterviewRoomStateDto
                {
                    InterviewId = interviewId,
                    Participants = await GetInterviewParticipantsAsync(interviewId),
                    IsRecording = false,
                    InterviewStatus = interview.Status.ToString(),
                    StartedAt = interview.Session?.StartedAt,
                    EndedAt = interview.Session?.EndedAt,
                    TranscriptionEnabled = true,
                    Settings = new Dictionary<string, object>()
                };

                _interviewRooms.TryAdd(interviewId, defaultState);
                _cache.Set(cacheKey, defaultState, TimeSpan.FromMinutes(5));
                return defaultState;
            }

            return null;
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error getting interview room state for {InterviewId}", interviewId);
            return null;
        }
    }

    public async Task UpdateInterviewRoomStateAsync(string interviewId, InterviewRoomStateDto state)
    {
        try
        {
            _interviewRooms.AddOrUpdate(interviewId, state, (key, existingState) => state);
            
            // Update cache
            var cacheKey = $"interview_room_state_{interviewId}";
            _cache.Set(cacheKey, state, TimeSpan.FromMinutes(5));

            _logger.LogInformation("Updated interview room state for {InterviewId}", interviewId);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error updating interview room state for {InterviewId}", interviewId);
        }
    }

    public async Task SendMessageToInterviewAsync(string interviewId, InterviewMessageDto message)
    {
        try
        {
            // This method would typically work with IHubContext to send messages
            // For now, we'll log the message and store it if needed
            _logger.LogInformation("Message sent to interview {InterviewId}: {Message}", 
                interviewId, message.Message);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error sending message to interview {InterviewId}", interviewId);
        }
    }

    public async Task SendTranscriptionUpdateAsync(string interviewId, TranscriptionUpdateDto transcription)
    {
        try
        {
            // Update the interview session with the transcription if it's final
            if (!transcription.IsPartial && !string.IsNullOrEmpty(transcription.TranscriptionChunk))
            {
                var session = await _context.InterviewSessions
                    .FirstOrDefaultAsync(s => s.InterviewId.ToString() == interviewId);

                if (session != null)
                {
                    // Append to existing transcription
                    session.Transcription += $"\n[{transcription.Timestamp:HH:mm:ss}] {transcription.SpeakerId}: {transcription.TranscriptionChunk}";
                    await _context.SaveChangesAsync();
                }
            }

            _logger.LogDebug("Transcription update sent for interview {InterviewId}", interviewId);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error sending transcription update for interview {InterviewId}", interviewId);
        }
    }

    public async Task BroadcastAIQuestionsAsync(string interviewId, AIQuestionsBroadcastDto questions)
    {
        try
        {
            // Store AI questions in the interview session
            var session = await _context.InterviewSessions
                .FirstOrDefaultAsync(s => s.InterviewId.ToString() == interviewId);

            if (session != null)
            {
                // Serialize and store AI questions
                var questionsJson = System.Text.Json.JsonSerializer.Serialize(questions.Questions);
                session.AIGeneratedQuestions = questionsJson;
                await _context.SaveChangesAsync();
            }

            _logger.LogInformation("AI questions broadcasted for interview {InterviewId}", interviewId);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error broadcasting AI questions for interview {InterviewId}", interviewId);
        }
    }

    public async Task UpdateRecordingStatusAsync(string interviewId, RecordingStatusDto recordingStatus)
    {
        try
        {
            // Update interview room state
            var roomState = await GetInterviewRoomStateAsync(interviewId);
            if (roomState != null)
            {
                roomState.IsRecording = recordingStatus.IsRecording;
                await UpdateInterviewRoomStateAsync(interviewId, roomState);
            }

            // Update interview session if recording URL is provided
            if (!string.IsNullOrEmpty(recordingStatus.RecordingUrl))
            {
                var session = await _context.InterviewSessions
                    .FirstOrDefaultAsync(s => s.InterviewId.ToString() == interviewId);

                if (session != null)
                {
                    session.RecordingUrl = recordingStatus.RecordingUrl;
                    await _context.SaveChangesAsync();
                }
            }

            _logger.LogInformation("Recording status updated for interview {InterviewId}: {IsRecording}", 
                interviewId, recordingStatus.IsRecording);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error updating recording status for interview {InterviewId}", interviewId);
        }
    }

    public async Task UpdateInterviewStatusAsync(string interviewId, InterviewStatusUpdateDto statusUpdate)
    {
        try
        {
            // Update interview status in database
            if (Guid.TryParse(interviewId, out var interviewGuid))
            {
                var interview = await _context.Interviews
                    .FirstOrDefaultAsync(i => i.Id == interviewGuid);

                if (interview != null && Enum.TryParse<Core.Entities.InterviewStatus>(statusUpdate.Status, true, out var status))
                {
                    interview.Status = status;
                    await _context.SaveChangesAsync();
                }
            }

            // Update room state
            var roomState = await GetInterviewRoomStateAsync(interviewId);
            if (roomState != null)
            {
                roomState.InterviewStatus = statusUpdate.Status;
                await UpdateInterviewRoomStateAsync(interviewId, roomState);
            }

            _logger.LogInformation("Interview status updated for {InterviewId}: {Status}", 
                interviewId, statusUpdate.Status);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error updating interview status for {InterviewId}", interviewId);
        }
    }

    public async Task SendWebRTCSignalAsync(WebRTCSignalDto signal)
    {
        try
        {
            // This method would typically work with IHubContext to send WebRTC signals
            // For now, we'll log the signal
            _logger.LogDebug("WebRTC signal sent for interview {InterviewId}: {Type}", 
                signal.InterviewId, signal.Type);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error sending WebRTC signal for interview {InterviewId}", signal.InterviewId);
        }
    }

    public async Task<bool> CanUserJoinInterviewAsync(string interviewId, string userId, string userRole)
    {
        try
        {
            if (!Guid.TryParse(interviewId, out var interviewGuid) || !Guid.TryParse(userId, out var userGuid))
            {
                return false;
            }

            var interview = await _context.Interviews
                .FirstOrDefaultAsync(i => i.Id == interviewGuid);

            if (interview == null)
            {
                return false;
            }

            // Check if user is authorized to join this interview
            switch (userRole.ToLower())
            {
                case "hr":
                    return interview.HRId == userGuid;
                case "interviewer":
                    return interview.InterviewerId == userGuid;
                case "superadmin":
                    return true; // SuperAdmin can join any interview
                default:
                    return false; // Candidates would need special handling with guest tokens
            }
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error checking if user {UserId} can join interview {InterviewId}", 
                userId, interviewId);
            return false;
        }
    }

    public async Task CleanupInterviewRoomAsync(string interviewId)
    {
        try
        {
            // Remove from in-memory storage
            _interviewRooms.TryRemove(interviewId, out _);
            _interviewParticipants.TryRemove(interviewId, out _);

            // Remove from cache
            var cacheKey = $"interview_room_state_{interviewId}";
            _cache.Remove(cacheKey);

            _logger.LogInformation("Cleaned up interview room data for {InterviewId}", interviewId);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error cleaning up interview room {InterviewId}", interviewId);
        }
    }
}