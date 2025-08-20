using InterviewApp.Core.DTOs;
using InterviewApp.Core.Entities;
using InterviewApp.Core.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using System.Security.Claims;

namespace InterviewApp.API.Controllers;

[ApiController]
[Route("api/[controller]")]
[Authorize]
public class InterviewController : ControllerBase
{
    private readonly IInterviewService _interviewService;
    private readonly ILogger<InterviewController> _logger;

    public InterviewController(IInterviewService interviewService, ILogger<InterviewController> logger)
    {
        _interviewService = interviewService;
        _logger = logger;
    }

    /// <summary>
    /// Create a new interview (HR only)
    /// </summary>
    [HttpPost]
    [Authorize(Roles = "HR,SuperAdmin")]
    public async Task<ActionResult<InterviewDto>> CreateInterview([FromBody] CreateInterviewDto createDto)
    {
        try
        {
            var userId = GetCurrentUserId();
            var interview = await _interviewService.CreateInterviewAsync(createDto, userId);
            
            _logger.LogInformation("Interview created successfully with ID: {InterviewId}", interview.Id);
            
            return CreatedAtAction(nameof(GetInterview), new { id = interview.Id }, interview);
        }
        catch (ArgumentException ex)
        {
            _logger.LogWarning("Invalid argument when creating interview: {Message}", ex.Message);
            return BadRequest(new { error = ex.Message });
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error creating interview");
            return StatusCode(500, new { error = "An error occurred while creating the interview" });
        }
    }

    /// <summary>
    /// Get interview by ID
    /// </summary>
    [HttpGet("{id}")]
    public async Task<ActionResult<InterviewDto>> GetInterview(Guid id)
    {
        try
        {
            var userId = GetCurrentUserId();
            var userRole = GetCurrentUserRole();

            // Check authorization
            if (!await _interviewService.CanUserAccessInterviewAsync(id, userId, userRole))
            {
                return Forbid("You don't have permission to access this interview");
            }

            var interview = await _interviewService.GetInterviewByIdAsync(id);
            if (interview == null)
            {
                return NotFound(new { error = "Interview not found" });
            }

            return Ok(interview);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error retrieving interview with ID: {InterviewId}", id);
            return StatusCode(500, new { error = "An error occurred while retrieving the interview" });
        }
    }

    /// <summary>
    /// Update interview
    /// </summary>
    [HttpPut("{id}")]
    public async Task<ActionResult<InterviewDto>> UpdateInterview(Guid id, [FromBody] UpdateInterviewDto updateDto)
    {
        try
        {
            var userId = GetCurrentUserId();
            var interview = await _interviewService.UpdateInterviewAsync(id, updateDto, userId);
            
            _logger.LogInformation("Interview updated successfully with ID: {InterviewId}", id);
            
            return Ok(interview);
        }
        catch (ArgumentException ex)
        {
            _logger.LogWarning("Invalid argument when updating interview {InterviewId}: {Message}", id, ex.Message);
            return BadRequest(new { error = ex.Message });
        }
        catch (UnauthorizedAccessException ex)
        {
            _logger.LogWarning("Unauthorized access when updating interview {InterviewId}: {Message}", id, ex.Message);
            return Forbid(ex.Message);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error updating interview with ID: {InterviewId}", id);
            return StatusCode(500, new { error = "An error occurred while updating the interview" });
        }
    }

    /// <summary>
    /// Delete interview
    /// </summary>
    [HttpDelete("{id}")]
    public async Task<ActionResult> DeleteInterview(Guid id)
    {
        try
        {
            var userId = GetCurrentUserId();
            var result = await _interviewService.DeleteInterviewAsync(id, userId);
            
            if (!result)
            {
                return NotFound(new { error = "Interview not found" });
            }

            _logger.LogInformation("Interview deleted successfully with ID: {InterviewId}", id);
            
            return NoContent();
        }
        catch (UnauthorizedAccessException ex)
        {
            _logger.LogWarning("Unauthorized access when deleting interview {InterviewId}: {Message}", id, ex.Message);
            return Forbid(ex.Message);
        }
        catch (InvalidOperationException ex)
        {
            _logger.LogWarning("Invalid operation when deleting interview {InterviewId}: {Message}", id, ex.Message);
            return BadRequest(new { error = ex.Message });
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error deleting interview with ID: {InterviewId}", id);
            return StatusCode(500, new { error = "An error occurred while deleting the interview" });
        }
    }

    /// <summary>
    /// Cancel interview
    /// </summary>
    [HttpPost("{id}/cancel")]
    public async Task<ActionResult> CancelInterview(Guid id, [FromBody] CancelInterviewDto cancelDto)
    {
        try
        {
            var userId = GetCurrentUserId();
            var result = await _interviewService.CancelInterviewAsync(id, userId, cancelDto.Reason ?? "");
            
            if (!result)
            {
                return NotFound(new { error = "Interview not found" });
            }

            _logger.LogInformation("Interview cancelled successfully with ID: {InterviewId}", id);
            
            return Ok(new { message = "Interview cancelled successfully" });
        }
        catch (UnauthorizedAccessException ex)
        {
            _logger.LogWarning("Unauthorized access when cancelling interview {InterviewId}: {Message}", id, ex.Message);
            return Forbid(ex.Message);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error cancelling interview with ID: {InterviewId}", id);
            return StatusCode(500, new { error = "An error occurred while cancelling the interview" });
        }
    }

    /// <summary>
    /// Get interviews with filtering and pagination
    /// </summary>
    [HttpGet]
    public async Task<ActionResult<PagedResult<InterviewListDto>>> GetInterviews([FromQuery] InterviewFilterDto filter)
    {
        try
        {
            var userId = GetCurrentUserId();
            var userRole = GetCurrentUserRole();

            // Apply role-based filtering
            if (userRole == UserRole.HR)
            {
                filter.HRId = userId;
            }
            else if (userRole == UserRole.Interviewer)
            {
                filter.InterviewerId = userId;
            }
            // SuperAdmin can see all interviews

            var (interviews, totalCount) = await _interviewService.GetInterviewsAsync(filter);
            
            var result = new PagedResult<InterviewListDto>
            {
                Items = interviews,
                TotalCount = totalCount,
                Page = filter.Page,
                PageSize = filter.PageSize,
                TotalPages = (int)Math.Ceiling((double)totalCount / filter.PageSize)
            };

            return Ok(result);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error retrieving interviews");
            return StatusCode(500, new { error = "An error occurred while retrieving interviews" });
        }
    }

    /// <summary>
    /// Get interviews by HR
    /// </summary>
    [HttpGet("hr/{hrId}")]
    [Authorize(Roles = "HR,SuperAdmin")]
    public async Task<ActionResult<List<InterviewListDto>>> GetInterviewsByHR(Guid hrId, [FromQuery] InterviewStatus? status = null)
    {
        try
        {
            var currentUserId = GetCurrentUserId();
            var currentUserRole = GetCurrentUserRole();

            // HR can only see their own interviews, SuperAdmin can see any HR's interviews
            if (currentUserRole == UserRole.HR && currentUserId != hrId)
            {
                return Forbid("You can only access your own interviews");
            }

            var interviews = await _interviewService.GetInterviewsByHRAsync(hrId, status);
            return Ok(interviews);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error retrieving interviews for HR: {HRId}", hrId);
            return StatusCode(500, new { error = "An error occurred while retrieving interviews" });
        }
    }

    /// <summary>
    /// Get interviews by Interviewer
    /// </summary>
    [HttpGet("interviewer/{interviewerId}")]
    [Authorize(Roles = "Interviewer,SuperAdmin")]
    public async Task<ActionResult<List<InterviewListDto>>> GetInterviewsByInterviewer(Guid interviewerId, [FromQuery] InterviewStatus? status = null)
    {
        try
        {
            var currentUserId = GetCurrentUserId();
            var currentUserRole = GetCurrentUserRole();

            // Interviewer can only see their own interviews, SuperAdmin can see any interviewer's interviews
            if (currentUserRole == UserRole.Interviewer && currentUserId != interviewerId)
            {
                return Forbid("You can only access your own interviews");
            }

            var interviews = await _interviewService.GetInterviewsByInterviewerAsync(interviewerId, status);
            return Ok(interviews);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error retrieving interviews for Interviewer: {InterviewerId}", interviewerId);
            return StatusCode(500, new { error = "An error occurred while retrieving interviews" });
        }
    }

    /// <summary>
    /// Get upcoming interviews for current user
    /// </summary>
    [HttpGet("upcoming")]
    public async Task<ActionResult<List<InterviewListDto>>> GetUpcomingInterviews()
    {
        try
        {
            var userId = GetCurrentUserId();
            var userRole = GetCurrentUserRole();

            var interviews = await _interviewService.GetUpcomingInterviewsAsync(userId, userRole);
            return Ok(interviews);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error retrieving upcoming interviews for user: {UserId}", GetCurrentUserId());
            return StatusCode(500, new { error = "An error occurred while retrieving upcoming interviews" });
        }
    }

    /// <summary>
    /// Start interview (Interviewer only)
    /// </summary>
    [HttpPost("{id}/start")]
    [Authorize(Roles = "Interviewer")]
    public async Task<ActionResult> StartInterview(Guid id)
    {
        try
        {
            var userId = GetCurrentUserId();
            var result = await _interviewService.StartInterviewAsync(id, userId);
            
            if (!result)
            {
                return NotFound(new { error = "Interview not found" });
            }

            _logger.LogInformation("Interview started successfully with ID: {InterviewId}", id);
            
            return Ok(new { message = "Interview started successfully" });
        }
        catch (UnauthorizedAccessException ex)
        {
            _logger.LogWarning("Unauthorized access when starting interview {InterviewId}: {Message}", id, ex.Message);
            return Forbid(ex.Message);
        }
        catch (InvalidOperationException ex)
        {
            _logger.LogWarning("Invalid operation when starting interview {InterviewId}: {Message}", id, ex.Message);
            return BadRequest(new { error = ex.Message });
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error starting interview with ID: {InterviewId}", id);
            return StatusCode(500, new { error = "An error occurred while starting the interview" });
        }
    }

    /// <summary>
    /// Complete interview (Interviewer only)
    /// </summary>
    [HttpPost("{id}/complete")]
    [Authorize(Roles = "Interviewer")]
    public async Task<ActionResult> CompleteInterview(Guid id)
    {
        try
        {
            var userId = GetCurrentUserId();
            var result = await _interviewService.CompleteInterviewAsync(id, userId);
            
            if (!result)
            {
                return NotFound(new { error = "Interview not found" });
            }

            _logger.LogInformation("Interview completed successfully with ID: {InterviewId}", id);
            
            return Ok(new { message = "Interview completed successfully" });
        }
        catch (UnauthorizedAccessException ex)
        {
            _logger.LogWarning("Unauthorized access when completing interview {InterviewId}: {Message}", id, ex.Message);
            return Forbid(ex.Message);
        }
        catch (InvalidOperationException ex)
        {
            _logger.LogWarning("Invalid operation when completing interview {InterviewId}: {Message}", id, ex.Message);
            return BadRequest(new { error = ex.Message });
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error completing interview with ID: {InterviewId}", id);
            return StatusCode(500, new { error = "An error occurred while completing the interview" });
        }
    }

    /// <summary>
    /// Update interview status
    /// </summary>
    [HttpPut("{id}/status")]
    public async Task<ActionResult> UpdateInterviewStatus(Guid id, [FromBody] UpdateInterviewStatusDto statusDto)
    {
        try
        {
            var userId = GetCurrentUserId();
            var result = await _interviewService.UpdateInterviewStatusAsync(id, statusDto.Status, userId);
            
            if (!result)
            {
                return NotFound(new { error = "Interview not found" });
            }

            _logger.LogInformation("Interview status updated successfully for ID: {InterviewId}", id);
            
            return Ok(new { message = "Interview status updated successfully" });
        }
        catch (UnauthorizedAccessException ex)
        {
            _logger.LogWarning("Unauthorized access when updating interview status {InterviewId}: {Message}", id, ex.Message);
            return Forbid(ex.Message);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error updating interview status for ID: {InterviewId}", id);
            return StatusCode(500, new { error = "An error occurred while updating interview status" });
        }
    }

    /// <summary>
    /// Upload candidate resume
    /// </summary>
    [HttpPost("{id}/resume")]
    [Authorize(Roles = "HR,SuperAdmin")]
    public async Task<ActionResult> UploadResume(Guid id, IFormFile file)
    {
        try
        {
            if (file == null || file.Length == 0)
            {
                return BadRequest(new { error = "No file provided" });
            }

            // Validate file type
            var allowedTypes = new[] { "application/pdf", "application/msword", "application/vnd.openxmlformats-officedocument.wordprocessingml.document", "text/plain" };
            if (!allowedTypes.Contains(file.ContentType))
            {
                return BadRequest(new { error = "Invalid file type. Only PDF, DOC, DOCX, and TXT files are allowed" });
            }

            // Validate file size (max 5MB)
            if (file.Length > 5 * 1024 * 1024)
            {
                return BadRequest(new { error = "File size exceeds 5MB limit" });
            }

            var userId = GetCurrentUserId();
            
            using var memoryStream = new MemoryStream();
            await file.CopyToAsync(memoryStream);
            
            var resumeDto = new ResumeUploadDto
            {
                FileName = file.FileName,
                ContentType = file.ContentType,
                Content = memoryStream.ToArray()
            };

            var result = await _interviewService.UploadResumeAsync(id, resumeDto, userId);
            
            _logger.LogInformation("Resume uploaded successfully for interview ID: {InterviewId}", id);
            
            return Ok(new { message = result });
        }
        catch (ArgumentException ex)
        {
            _logger.LogWarning("Invalid argument when uploading resume for interview {InterviewId}: {Message}", id, ex.Message);
            return BadRequest(new { error = ex.Message });
        }
        catch (UnauthorizedAccessException ex)
        {
            _logger.LogWarning("Unauthorized access when uploading resume for interview {InterviewId}: {Message}", id, ex.Message);
            return Forbid(ex.Message);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error uploading resume for interview ID: {InterviewId}", id);
            return StatusCode(500, new { error = "An error occurred while uploading the resume" });
        }
    }

    /// <summary>
    /// Download candidate resume
    /// </summary>
    [HttpGet("{id}/resume")]
    public async Task<ActionResult> GetResume(Guid id)
    {
        try
        {
            var userId = GetCurrentUserId();
            var resumeContent = await _interviewService.GetResumeAsync(id, userId);
            
            if (resumeContent == null)
            {
                return NotFound(new { error = "Resume not found" });
            }

            return File(resumeContent, "application/octet-stream", $"resume_{id}.pdf");
        }
        catch (UnauthorizedAccessException ex)
        {
            _logger.LogWarning("Unauthorized access when downloading resume for interview {InterviewId}: {Message}", id, ex.Message);
            return Forbid(ex.Message);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error downloading resume for interview ID: {InterviewId}", id);
            return StatusCode(500, new { error = "An error occurred while downloading the resume" });
        }
    }

    /// <summary>
    /// Update candidate data
    /// </summary>
    [HttpPut("{id}/candidate")]
    [Authorize(Roles = "HR,SuperAdmin")]
    public async Task<ActionResult> UpdateCandidateData(Guid id, [FromBody] UpdateCandidateDataDto candidateDto)
    {
        try
        {
            var userId = GetCurrentUserId();
            var result = await _interviewService.UpdateCandidateDataAsync(id, candidateDto.CandidateName, candidateDto.CandidateEmail, userId);
            
            if (!result)
            {
                return NotFound(new { error = "Interview not found" });
            }

            _logger.LogInformation("Candidate data updated successfully for interview ID: {InterviewId}", id);
            
            return Ok(new { message = "Candidate data updated successfully" });
        }
        catch (UnauthorizedAccessException ex)
        {
            _logger.LogWarning("Unauthorized access when updating candidate data for interview {InterviewId}: {Message}", id, ex.Message);
            return Forbid(ex.Message);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error updating candidate data for interview ID: {InterviewId}", id);
            return StatusCode(500, new { error = "An error occurred while updating candidate data" });
        }
    }

    /// <summary>
    /// Get meeting link for interview
    /// </summary>
    [HttpGet("{id}/meeting-link")]
    public async Task<ActionResult<string>> GetMeetingLink(Guid id)
    {
        try
        {
            var userId = GetCurrentUserId();
            var meetingLink = await _interviewService.GetMeetingLinkAsync(id, userId);
            
            if (meetingLink == null)
            {
                return NotFound(new { error = "Interview not found" });
            }

            return Ok(new { meetingLink });
        }
        catch (UnauthorizedAccessException ex)
        {
            _logger.LogWarning("Unauthorized access when getting meeting link for interview {InterviewId}: {Message}", id, ex.Message);
            return Forbid(ex.Message);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error getting meeting link for interview ID: {InterviewId}", id);
            return StatusCode(500, new { error = "An error occurred while getting the meeting link" });
        }
    }

    /// <summary>
    /// Send interview notification
    /// </summary>
    [HttpPost("{id}/notify")]
    [Authorize(Roles = "HR,SuperAdmin")]
    public async Task<ActionResult> SendNotification(Guid id, [FromBody] SendNotificationDto notificationDto)
    {
        try
        {
            await _interviewService.SendInterviewNotificationAsync(id, notificationDto.NotificationType);
            
            _logger.LogInformation("Notification sent successfully for interview ID: {InterviewId}", id);
            
            return Ok(new { message = "Notification sent successfully" });
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error sending notification for interview ID: {InterviewId}", id);
            return StatusCode(500, new { error = "An error occurred while sending the notification" });
        }
    }

    /// <summary>
    /// Send interview reminder
    /// </summary>
    [HttpPost("{id}/reminder")]
    [Authorize(Roles = "HR,SuperAdmin")]
    public async Task<ActionResult> SendReminder(Guid id)
    {
        try
        {
            await _interviewService.SendInterviewReminderAsync(id);
            
            _logger.LogInformation("Reminder sent successfully for interview ID: {InterviewId}", id);
            
            return Ok(new { message = "Reminder sent successfully" });
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error sending reminder for interview ID: {InterviewId}", id);
            return StatusCode(500, new { error = "An error occurred while sending the reminder" });
        }
    }

    private Guid GetCurrentUserId()
    {
        var userIdClaim = User.FindFirst(ClaimTypes.NameIdentifier)?.Value;
        if (string.IsNullOrEmpty(userIdClaim) || !Guid.TryParse(userIdClaim, out var userId))
        {
            throw new UnauthorizedAccessException("Invalid user ID in token");
        }
        return userId;
    }

    private UserRole GetCurrentUserRole()
    {
        var roleClaim = User.FindFirst(ClaimTypes.Role)?.Value;
        if (string.IsNullOrEmpty(roleClaim) || !Enum.TryParse<UserRole>(roleClaim, out var role))
        {
            throw new UnauthorizedAccessException("Invalid role in token");
        }
        return role;
    }
}

// Additional DTOs for specific endpoints
public class CancelInterviewDto
{
    public string? Reason { get; set; }
}

public class UpdateInterviewStatusDto
{
    public InterviewStatus Status { get; set; }
}

public class UpdateCandidateDataDto
{
    public string CandidateName { get; set; } = string.Empty;
    public string CandidateEmail { get; set; } = string.Empty;
}

public class SendNotificationDto
{
    public string NotificationType { get; set; } = string.Empty;
}

public class PagedResult<T>
{
    public List<T> Items { get; set; } = new();
    public int TotalCount { get; set; }
    public int Page { get; set; }
    public int PageSize { get; set; }
    public int TotalPages { get; set; }
}