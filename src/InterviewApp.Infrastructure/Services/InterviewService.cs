using InterviewApp.Core.DTOs;
using InterviewApp.Core.Entities;
using InterviewApp.Core.Interfaces;
using InterviewApp.Infrastructure.Data;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;

namespace InterviewApp.Infrastructure.Services;

public class InterviewService : IInterviewService
{
    private readonly ApplicationDbContext _context;
    private readonly ILogger<InterviewService> _logger;

    public InterviewService(ApplicationDbContext context, ILogger<InterviewService> logger)
    {
        _context = context;
        _logger = logger;
    }

    public async Task<InterviewDto> CreateInterviewAsync(CreateInterviewDto createDto, Guid hrId)
    {
        try
        {
            // Validate interviewer exists and has correct role
            var interviewer = await _context.Users.FindAsync(createDto.InterviewerId);
            if (interviewer == null || interviewer.Role != UserRole.Interviewer)
            {
                throw new ArgumentException("Invalid interviewer specified");
            }

            // Validate HR exists
            var hr = await _context.Users.FindAsync(hrId);
            if (hr == null || hr.Role != UserRole.HR)
            {
                throw new ArgumentException("Invalid HR user");
            }

            var interview = new Interview
            {
                Id = Guid.NewGuid(),
                HRId = hrId,
                InterviewerId = createDto.InterviewerId,
                CandidateName = createDto.CandidateName,
                CandidateEmail = createDto.CandidateEmail,
                CandidateResume = createDto.CandidateResume,
                RequiredTechnologies = createDto.RequiredTechnologies,
                ExperienceLevel = createDto.ExperienceLevel,
                ScheduledAt = createDto.ScheduledAt,
                Status = InterviewStatus.Scheduled,
                MeetingLink = await GenerateMeetingLinkAsync(Guid.NewGuid()),
                CreatedAt = DateTime.UtcNow
            };

            _context.Interviews.Add(interview);
            await _context.SaveChangesAsync();

            _logger.LogInformation("Interview created with ID: {InterviewId} by HR: {HRId}", interview.Id, hrId);

            return await MapToInterviewDtoAsync(interview);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error creating interview for HR: {HRId}", hrId);
            throw;
        }
    }

    public async Task<InterviewDto?> GetInterviewByIdAsync(Guid id)
    {
        try
        {
            var interview = await _context.Interviews
                .Include(i => i.HR)
                .Include(i => i.Interviewer)
                .Include(i => i.Session)
                    .ThenInclude(s => s!.Feedback)
                .FirstOrDefaultAsync(i => i.Id == id);

            return interview != null ? await MapToInterviewDtoAsync(interview) : null;
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error retrieving interview with ID: {InterviewId}", id);
            throw;
        }
    }

    public async Task<InterviewDto> UpdateInterviewAsync(Guid id, UpdateInterviewDto updateDto, Guid userId)
    {
        try
        {
            var interview = await _context.Interviews.FindAsync(id);
            if (interview == null)
            {
                throw new ArgumentException("Interview not found");
            }

            // Check authorization
            if (!await CanUserModifyInterviewAsync(id, userId, await GetUserRoleAsync(userId)))
            {
                throw new UnauthorizedAccessException("User not authorized to modify this interview");
            }

            // Update fields if provided
            if (updateDto.InterviewerId.HasValue)
            {
                var interviewer = await _context.Users.FindAsync(updateDto.InterviewerId.Value);
                if (interviewer == null || interviewer.Role != UserRole.Interviewer)
                {
                    throw new ArgumentException("Invalid interviewer specified");
                }
                interview.InterviewerId = updateDto.InterviewerId.Value;
            }

            if (!string.IsNullOrEmpty(updateDto.CandidateName))
                interview.CandidateName = updateDto.CandidateName;

            if (!string.IsNullOrEmpty(updateDto.CandidateEmail))
                interview.CandidateEmail = updateDto.CandidateEmail;

            if (!string.IsNullOrEmpty(updateDto.CandidateResume))
                interview.CandidateResume = updateDto.CandidateResume;

            if (updateDto.RequiredTechnologies != null)
                interview.RequiredTechnologies = updateDto.RequiredTechnologies;

            if (updateDto.ExperienceLevel.HasValue)
                interview.ExperienceLevel = updateDto.ExperienceLevel.Value;

            if (updateDto.ScheduledAt.HasValue)
                interview.ScheduledAt = updateDto.ScheduledAt.Value;

            if (updateDto.Status.HasValue)
                interview.Status = updateDto.Status.Value;

            await _context.SaveChangesAsync();

            _logger.LogInformation("Interview updated with ID: {InterviewId} by user: {UserId}", id, userId);

            return await MapToInterviewDtoAsync(interview);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error updating interview with ID: {InterviewId}", id);
            throw;
        }
    }

    public async Task<bool> DeleteInterviewAsync(Guid id, Guid userId)
    {
        try
        {
            var interview = await _context.Interviews.FindAsync(id);
            if (interview == null)
            {
                return false;
            }

            // Check authorization
            if (!await CanUserModifyInterviewAsync(id, userId, await GetUserRoleAsync(userId)))
            {
                throw new UnauthorizedAccessException("User not authorized to delete this interview");
            }

            // Only allow deletion if interview is scheduled
            if (interview.Status != InterviewStatus.Scheduled)
            {
                throw new InvalidOperationException("Can only delete scheduled interviews");
            }

            _context.Interviews.Remove(interview);
            await _context.SaveChangesAsync();

            _logger.LogInformation("Interview deleted with ID: {InterviewId} by user: {UserId}", id, userId);

            return true;
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error deleting interview with ID: {InterviewId}", id);
            throw;
        }
    }

    public async Task<bool> CancelInterviewAsync(Guid id, Guid userId, string reason = "")
    {
        try
        {
            var interview = await _context.Interviews.FindAsync(id);
            if (interview == null)
            {
                return false;
            }

            // Check authorization
            if (!await CanUserModifyInterviewAsync(id, userId, await GetUserRoleAsync(userId)))
            {
                throw new UnauthorizedAccessException("User not authorized to cancel this interview");
            }

            interview.Status = InterviewStatus.Cancelled;
            await _context.SaveChangesAsync();

            _logger.LogInformation("Interview cancelled with ID: {InterviewId} by user: {UserId}. Reason: {Reason}", 
                id, userId, reason);

            return true;
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error cancelling interview with ID: {InterviewId}", id);
            throw;
        }
    }

    public async Task<(List<InterviewListDto> interviews, int totalCount)> GetInterviewsAsync(InterviewFilterDto filter)
    {
        try
        {
            var query = _context.Interviews
                .Include(i => i.HR)
                .Include(i => i.Interviewer)
                .AsQueryable();

            // Apply filters
            if (filter.Status.HasValue)
                query = query.Where(i => i.Status == filter.Status.Value);

            if (filter.HRId.HasValue)
                query = query.Where(i => i.HRId == filter.HRId.Value);

            if (filter.InterviewerId.HasValue)
                query = query.Where(i => i.InterviewerId == filter.InterviewerId.Value);

            if (filter.FromDate.HasValue)
                query = query.Where(i => i.ScheduledAt >= filter.FromDate.Value);

            if (filter.ToDate.HasValue)
                query = query.Where(i => i.ScheduledAt <= filter.ToDate.Value);

            if (filter.ExperienceLevel.HasValue)
                query = query.Where(i => i.ExperienceLevel == filter.ExperienceLevel.Value);

            if (filter.Technologies != null && filter.Technologies.Any())
            {
                // For InMemory database, we need to use a simpler approach
                var allInterviews = await query
                    .Include(i => i.HR)
                    .Include(i => i.Interviewer)
                    .ToListAsync();
                    
                var techFilteredInterviews = allInterviews.Where(i => 
                    i.RequiredTechnologies.Any(tech => filter.Technologies.Contains(tech))).ToList();
                
                var techTotalCount = techFilteredInterviews.Count;
                
                var techResult = techFilteredInterviews
                    .OrderByDescending(i => i.CreatedAt)
                    .Skip((filter.Page - 1) * filter.PageSize)
                    .Take(filter.PageSize)
                    .Select(i => new InterviewListDto
                    {
                        Id = i.Id,
                        CandidateName = i.CandidateName,
                        CandidateEmail = i.CandidateEmail,
                        RequiredTechnologies = i.RequiredTechnologies,
                        ExperienceLevel = i.ExperienceLevel,
                        ScheduledAt = i.ScheduledAt,
                        Status = i.Status,
                        HRName = $"{i.HR.FirstName} {i.HR.LastName}",
                        InterviewerName = $"{i.Interviewer.FirstName} {i.Interviewer.LastName}",
                        CreatedAt = i.CreatedAt
                    })
                    .ToList();

                return (techResult, techTotalCount);
            }

            var totalCount = await query.CountAsync();

            var interviews = await query
                .OrderByDescending(i => i.CreatedAt)
                .Skip((filter.Page - 1) * filter.PageSize)
                .Take(filter.PageSize)
                .Select(i => new InterviewListDto
                {
                    Id = i.Id,
                    CandidateName = i.CandidateName,
                    CandidateEmail = i.CandidateEmail,
                    RequiredTechnologies = i.RequiredTechnologies,
                    ExperienceLevel = i.ExperienceLevel,
                    ScheduledAt = i.ScheduledAt,
                    Status = i.Status,
                    HRName = $"{i.HR.FirstName} {i.HR.LastName}",
                    InterviewerName = $"{i.Interviewer.FirstName} {i.Interviewer.LastName}",
                    CreatedAt = i.CreatedAt
                })
                .ToListAsync();

            return (interviews, totalCount);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error retrieving interviews with filter");
            throw;
        }
    }    public
 async Task<List<InterviewListDto>> GetInterviewsByHRAsync(Guid hrId, InterviewStatus? status = null)
    {
        try
        {
            var query = _context.Interviews
                .Include(i => i.HR)
                .Include(i => i.Interviewer)
                .Where(i => i.HRId == hrId);

            if (status.HasValue)
                query = query.Where(i => i.Status == status.Value);

            return await query
                .OrderByDescending(i => i.ScheduledAt)
                .Select(i => new InterviewListDto
                {
                    Id = i.Id,
                    CandidateName = i.CandidateName,
                    CandidateEmail = i.CandidateEmail,
                    RequiredTechnologies = i.RequiredTechnologies,
                    ExperienceLevel = i.ExperienceLevel,
                    ScheduledAt = i.ScheduledAt,
                    Status = i.Status,
                    HRName = $"{i.HR.FirstName} {i.HR.LastName}",
                    InterviewerName = $"{i.Interviewer.FirstName} {i.Interviewer.LastName}",
                    CreatedAt = i.CreatedAt
                })
                .ToListAsync();
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error retrieving interviews for HR: {HRId}", hrId);
            throw;
        }
    }

    public async Task<List<InterviewListDto>> GetInterviewsByInterviewerAsync(Guid interviewerId, InterviewStatus? status = null)
    {
        try
        {
            var query = _context.Interviews
                .Include(i => i.HR)
                .Include(i => i.Interviewer)
                .Where(i => i.InterviewerId == interviewerId);

            if (status.HasValue)
                query = query.Where(i => i.Status == status.Value);

            return await query
                .OrderByDescending(i => i.ScheduledAt)
                .Select(i => new InterviewListDto
                {
                    Id = i.Id,
                    CandidateName = i.CandidateName,
                    CandidateEmail = i.CandidateEmail,
                    RequiredTechnologies = i.RequiredTechnologies,
                    ExperienceLevel = i.ExperienceLevel,
                    ScheduledAt = i.ScheduledAt,
                    Status = i.Status,
                    HRName = $"{i.HR.FirstName} {i.HR.LastName}",
                    InterviewerName = $"{i.Interviewer.FirstName} {i.Interviewer.LastName}",
                    CreatedAt = i.CreatedAt
                })
                .ToListAsync();
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error retrieving interviews for Interviewer: {InterviewerId}", interviewerId);
            throw;
        }
    }

    public async Task<List<InterviewListDto>> GetUpcomingInterviewsAsync(Guid userId, UserRole userRole)
    {
        try
        {
            var query = _context.Interviews
                .Include(i => i.HR)
                .Include(i => i.Interviewer)
                .Where(i => i.Status == InterviewStatus.Scheduled && i.ScheduledAt > DateTime.UtcNow);

            query = userRole switch
            {
                UserRole.HR => query.Where(i => i.HRId == userId),
                UserRole.Interviewer => query.Where(i => i.InterviewerId == userId),
                UserRole.SuperAdmin => query, // SuperAdmin can see all
                _ => query.Where(i => false) // No access for other roles
            };

            return await query
                .OrderBy(i => i.ScheduledAt)
                .Select(i => new InterviewListDto
                {
                    Id = i.Id,
                    CandidateName = i.CandidateName,
                    CandidateEmail = i.CandidateEmail,
                    RequiredTechnologies = i.RequiredTechnologies,
                    ExperienceLevel = i.ExperienceLevel,
                    ScheduledAt = i.ScheduledAt,
                    Status = i.Status,
                    HRName = $"{i.HR.FirstName} {i.HR.LastName}",
                    InterviewerName = $"{i.Interviewer.FirstName} {i.Interviewer.LastName}",
                    CreatedAt = i.CreatedAt
                })
                .ToListAsync();
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error retrieving upcoming interviews for user: {UserId}", userId);
            throw;
        }
    }

    public async Task<bool> StartInterviewAsync(Guid interviewId, Guid userId)
    {
        try
        {
            var interview = await _context.Interviews.FindAsync(interviewId);
            if (interview == null)
            {
                return false;
            }

            // Only interviewer can start the interview
            if (interview.InterviewerId != userId)
            {
                throw new UnauthorizedAccessException("Only the assigned interviewer can start the interview");
            }

            if (interview.Status != InterviewStatus.Scheduled)
            {
                throw new InvalidOperationException("Interview must be in scheduled status to start");
            }

            interview.Status = InterviewStatus.InProgress;
            await _context.SaveChangesAsync();

            _logger.LogInformation("Interview started with ID: {InterviewId} by interviewer: {UserId}", interviewId, userId);

            return true;
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error starting interview with ID: {InterviewId}", interviewId);
            throw;
        }
    }

    public async Task<bool> CompleteInterviewAsync(Guid interviewId, Guid userId)
    {
        try
        {
            var interview = await _context.Interviews.FindAsync(interviewId);
            if (interview == null)
            {
                return false;
            }

            // Only interviewer can complete the interview
            if (interview.InterviewerId != userId)
            {
                throw new UnauthorizedAccessException("Only the assigned interviewer can complete the interview");
            }

            if (interview.Status != InterviewStatus.InProgress)
            {
                throw new InvalidOperationException("Interview must be in progress to complete");
            }

            interview.Status = InterviewStatus.Completed;
            await _context.SaveChangesAsync();

            _logger.LogInformation("Interview completed with ID: {InterviewId} by interviewer: {UserId}", interviewId, userId);

            return true;
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error completing interview with ID: {InterviewId}", interviewId);
            throw;
        }
    }

    public async Task<bool> UpdateInterviewStatusAsync(Guid interviewId, InterviewStatus status, Guid userId)
    {
        try
        {
            var interview = await _context.Interviews.FindAsync(interviewId);
            if (interview == null)
            {
                return false;
            }

            // Check authorization
            if (!await CanUserModifyInterviewAsync(interviewId, userId, await GetUserRoleAsync(userId)))
            {
                throw new UnauthorizedAccessException("User not authorized to modify this interview");
            }

            interview.Status = status;
            await _context.SaveChangesAsync();

            _logger.LogInformation("Interview status updated to {Status} for ID: {InterviewId} by user: {UserId}", 
                status, interviewId, userId);

            return true;
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error updating interview status for ID: {InterviewId}", interviewId);
            throw;
        }
    }

    public async Task<string> UploadResumeAsync(Guid interviewId, ResumeUploadDto resumeDto, Guid userId)
    {
        try
        {
            var interview = await _context.Interviews.FindAsync(interviewId);
            if (interview == null)
            {
                throw new ArgumentException("Interview not found");
            }

            // Check authorization
            if (!await CanUserModifyInterviewAsync(interviewId, userId, await GetUserRoleAsync(userId)))
            {
                throw new UnauthorizedAccessException("User not authorized to modify this interview");
            }

            // For now, store resume as base64 string in database
            // In production, this should be stored in cloud storage (Azure Blob, AWS S3, etc.)
            var resumeContent = Convert.ToBase64String(resumeDto.Content);
            interview.CandidateResume = resumeContent;

            await _context.SaveChangesAsync();

            _logger.LogInformation("Resume uploaded for interview ID: {InterviewId} by user: {UserId}", interviewId, userId);

            return $"Resume uploaded successfully for {resumeDto.FileName}";
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error uploading resume for interview ID: {InterviewId}", interviewId);
            throw;
        }
    }

    public async Task<byte[]?> GetResumeAsync(Guid interviewId, Guid userId)
    {
        try
        {
            var interview = await _context.Interviews.FindAsync(interviewId);
            if (interview == null)
            {
                return null;
            }

            // Check authorization
            if (!await CanUserAccessInterviewAsync(interviewId, userId, await GetUserRoleAsync(userId)))
            {
                throw new UnauthorizedAccessException("User not authorized to access this interview");
            }

            if (string.IsNullOrEmpty(interview.CandidateResume))
            {
                return null;
            }

            return Convert.FromBase64String(interview.CandidateResume);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error retrieving resume for interview ID: {InterviewId}", interviewId);
            throw;
        }
    }

    public async Task<bool> UpdateCandidateDataAsync(Guid interviewId, string candidateName, string candidateEmail, Guid userId)
    {
        try
        {
            var interview = await _context.Interviews.FindAsync(interviewId);
            if (interview == null)
            {
                return false;
            }

            // Check authorization
            if (!await CanUserModifyInterviewAsync(interviewId, userId, await GetUserRoleAsync(userId)))
            {
                throw new UnauthorizedAccessException("User not authorized to modify this interview");
            }

            interview.CandidateName = candidateName;
            interview.CandidateEmail = candidateEmail;

            await _context.SaveChangesAsync();

            _logger.LogInformation("Candidate data updated for interview ID: {InterviewId} by user: {UserId}", interviewId, userId);

            return true;
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error updating candidate data for interview ID: {InterviewId}", interviewId);
            throw;
        }
    }

    public async Task<string> GenerateMeetingLinkAsync(Guid interviewId)
    {
        // In a real implementation, this would integrate with a video conferencing service
        // For now, generate a simple meeting link
        var meetingId = Guid.NewGuid().ToString("N")[..8];
        return $"https://interview.app/meeting/{meetingId}";
    }

    public async Task<string?> GetMeetingLinkAsync(Guid interviewId, Guid userId)
    {
        try
        {
            var interview = await _context.Interviews.FindAsync(interviewId);
            if (interview == null)
            {
                return null;
            }

            // Check authorization
            if (!await CanUserAccessInterviewAsync(interviewId, userId, await GetUserRoleAsync(userId)))
            {
                throw new UnauthorizedAccessException("User not authorized to access this interview");
            }

            return interview.MeetingLink;
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error retrieving meeting link for interview ID: {InterviewId}", interviewId);
            throw;
        }
    }

    public async Task<bool> CanUserAccessInterviewAsync(Guid interviewId, Guid userId, UserRole userRole)
    {
        try
        {
            var interview = await _context.Interviews.FindAsync(interviewId);
            if (interview == null)
            {
                return false;
            }

            return userRole switch
            {
                UserRole.SuperAdmin => true,
                UserRole.HR => interview.HRId == userId,
                UserRole.Interviewer => interview.InterviewerId == userId,
                _ => false
            };
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error checking access for interview ID: {InterviewId}", interviewId);
            return false;
        }
    }

    public async Task<bool> CanUserModifyInterviewAsync(Guid interviewId, Guid userId, UserRole userRole)
    {
        try
        {
            var interview = await _context.Interviews.FindAsync(interviewId);
            if (interview == null)
            {
                return false;
            }

            return userRole switch
            {
                UserRole.SuperAdmin => true,
                UserRole.HR => interview.HRId == userId,
                UserRole.Interviewer => interview.InterviewerId == userId && interview.Status == InterviewStatus.Scheduled,
                _ => false
            };
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error checking modify permission for interview ID: {InterviewId}", interviewId);
            return false;
        }
    }

    public async Task SendInterviewNotificationAsync(Guid interviewId, string notificationType)
    {
        // Placeholder for notification implementation
        // This would integrate with email service, SMS, etc.
        _logger.LogInformation("Notification sent for interview ID: {InterviewId}, Type: {NotificationType}", 
            interviewId, notificationType);
        await Task.CompletedTask;
    }

    public async Task SendInterviewReminderAsync(Guid interviewId)
    {
        // Placeholder for reminder implementation
        _logger.LogInformation("Reminder sent for interview ID: {InterviewId}", interviewId);
        await Task.CompletedTask;
    }

    private async Task<InterviewDto> MapToInterviewDtoAsync(Interview interview)
    {
        // Load related entities if not already loaded
        if (interview.HR == null)
        {
            await _context.Entry(interview)
                .Reference(i => i.HR)
                .LoadAsync();
        }

        if (interview.Interviewer == null)
        {
            await _context.Entry(interview)
                .Reference(i => i.Interviewer)
                .LoadAsync();
        }

        if (interview.Session == null)
        {
            await _context.Entry(interview)
                .Reference(i => i.Session)
                .LoadAsync();
        }

        return new InterviewDto
        {
            Id = interview.Id,
            HRId = interview.HRId,
            InterviewerId = interview.InterviewerId,
            CandidateName = interview.CandidateName,
            CandidateEmail = interview.CandidateEmail,
            CandidateResume = interview.CandidateResume,
            RequiredTechnologies = interview.RequiredTechnologies,
            ExperienceLevel = interview.ExperienceLevel,
            ScheduledAt = interview.ScheduledAt,
            Status = interview.Status,
            MeetingLink = interview.MeetingLink,
            CreatedAt = interview.CreatedAt,
            HR = interview.HR != null ? new UserListDto
            {
                Id = interview.HR.Id,
                Email = interview.HR.Email!,
                FirstName = interview.HR.FirstName,
                LastName = interview.HR.LastName,
                Role = interview.HR.Role,
                IsActive = interview.HR.IsActive,
                CreatedAt = interview.HR.CreatedAt,
                UpdatedAt = interview.HR.UpdatedAt
            } : null,
            Interviewer = interview.Interviewer != null ? new UserListDto
            {
                Id = interview.Interviewer.Id,
                Email = interview.Interviewer.Email!,
                FirstName = interview.Interviewer.FirstName,
                LastName = interview.Interviewer.LastName,
                Role = interview.Interviewer.Role,
                IsActive = interview.Interviewer.IsActive,
                CreatedAt = interview.Interviewer.CreatedAt,
                UpdatedAt = interview.Interviewer.UpdatedAt
            } : null,
            Session = interview.Session != null ? new InterviewSessionDto
            {
                Id = interview.Session.Id,
                InterviewId = interview.Session.InterviewId,
                StartedAt = interview.Session.StartedAt,
                EndedAt = interview.Session.EndedAt,
                RecordingUrl = interview.Session.RecordingUrl,
                Transcription = interview.Session.Transcription,
                AIGeneratedQuestions = interview.Session.AIGeneratedQuestions,
                DatabaseQuestionsUsed = interview.Session.DatabaseQuestionsUsed,
                Status = interview.Session.Status
            } : null
        };
    }

    private async Task<UserRole> GetUserRoleAsync(Guid userId)
    {
        var user = await _context.Users.FindAsync(userId);
        return user?.Role ?? UserRole.HR; // Default fallback
    }
}