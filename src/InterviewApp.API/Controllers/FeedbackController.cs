using InterviewApp.Core.DTOs;
using InterviewApp.Core.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using System.Security.Claims;

namespace InterviewApp.API.Controllers;

[ApiController]
[Route("api/[controller]")]
[Authorize]
public class FeedbackController : ControllerBase
{
    private readonly IFeedbackService _feedbackService;
    private readonly ILogger<FeedbackController> _logger;

    public FeedbackController(IFeedbackService feedbackService, ILogger<FeedbackController> logger)
    {
        _feedbackService = feedbackService;
        _logger = logger;
    }

    /// <summary>
    /// Submit interviewer feedback for an interview session
    /// </summary>
    [HttpPost("submit/{interviewSessionId}")]
    [Authorize(Roles = "Interviewer")]
    public async Task<ActionResult<FeedbackResponseDto>> SubmitFeedback(
        Guid interviewSessionId, 
        [FromBody] FeedbackSubmissionDto feedbackDto)
    {
        try
        {
            var interviewerId = GetCurrentUserId();
            var result = await _feedbackService.SubmitFeedbackAsync(interviewSessionId, interviewerId, feedbackDto);
            
            _logger.LogInformation("Feedback submitted by interviewer {InterviewerId} for session {SessionId}", 
                interviewerId, interviewSessionId);
            
            return Ok(result);
        }
        catch (InvalidOperationException ex)
        {
            _logger.LogWarning("Invalid operation: {Message}", ex.Message);
            return BadRequest(new { error = ex.Message });
        }
        catch (UnauthorizedAccessException ex)
        {
            _logger.LogWarning("Unauthorized access: {Message}", ex.Message);
            return Forbid();
        }
        catch (ArgumentException ex)
        {
            _logger.LogWarning("Invalid argument: {Message}", ex.Message);
            return NotFound(new { error = ex.Message });
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error submitting feedback for session {SessionId}", interviewSessionId);
            return StatusCode(500, new { error = "An error occurred while submitting feedback" });
        }
    }

    /// <summary>
    /// Get feedback for a specific interview session
    /// </summary>
    [HttpGet("session/{interviewSessionId}")]
    [Authorize(Roles = "HR,Interviewer,SuperAdmin")]
    public async Task<ActionResult<FeedbackResponseDto>> GetFeedback(Guid interviewSessionId)
    {
        try
        {
            var feedback = await _feedbackService.GetFeedbackAsync(interviewSessionId);
            
            if (feedback == null)
            {
                return NotFound(new { error = "Feedback not found for this interview session" });
            }

            return Ok(feedback);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error retrieving feedback for session {SessionId}", interviewSessionId);
            return StatusCode(500, new { error = "An error occurred while retrieving feedback" });
        }
    }

    /// <summary>
    /// Generate comprehensive assessment report
    /// </summary>
    [HttpGet("assessment/{interviewSessionId}")]
    [Authorize(Roles = "HR,SuperAdmin")]
    public async Task<ActionResult<ComprehensiveAssessmentDto>> GetComprehensiveAssessment(Guid interviewSessionId)
    {
        try
        {
            var assessment = await _feedbackService.GenerateComprehensiveAssessmentAsync(interviewSessionId);
            return Ok(assessment);
        }
        catch (ArgumentException ex)
        {
            _logger.LogWarning("Invalid argument: {Message}", ex.Message);
            return NotFound(new { error = ex.Message });
        }
        catch (InvalidOperationException ex)
        {
            _logger.LogWarning("Invalid operation: {Message}", ex.Message);
            return BadRequest(new { error = ex.Message });
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error generating comprehensive assessment for session {SessionId}", interviewSessionId);
            return StatusCode(500, new { error = "An error occurred while generating assessment" });
        }
    }

    /// <summary>
    /// Resend assessment report to HR
    /// </summary>
    [HttpPost("resend-assessment/{interviewSessionId}")]
    [Authorize(Roles = "HR,SuperAdmin")]
    public async Task<ActionResult> ResendAssessmentToHR(Guid interviewSessionId)
    {
        try
        {
            var success = await _feedbackService.SendAssessmentToHRAsync(interviewSessionId);
            
            if (success)
            {
                return Ok(new { message = "Assessment report sent successfully" });
            }
            else
            {
                return StatusCode(500, new { error = "Failed to send assessment report" });
            }
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error resending assessment for session {SessionId}", interviewSessionId);
            return StatusCode(500, new { error = "An error occurred while sending assessment" });
        }
    }

    /// <summary>
    /// Get feedback history for current interviewer
    /// </summary>
    [HttpGet("interviewer/history")]
    [Authorize(Roles = "Interviewer")]
    public async Task<ActionResult<List<FeedbackResponseDto>>> GetInterviewerFeedbackHistory(
        [FromQuery] int page = 1, 
        [FromQuery] int pageSize = 10)
    {
        try
        {
            var interviewerId = GetCurrentUserId();
            var feedbacks = await _feedbackService.GetInterviewerFeedbackHistoryAsync(interviewerId, page, pageSize);
            
            return Ok(feedbacks);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error retrieving feedback history for interviewer");
            return StatusCode(500, new { error = "An error occurred while retrieving feedback history" });
        }
    }

    /// <summary>
    /// Get feedback history for current HR
    /// </summary>
    [HttpGet("hr/history")]
    [Authorize(Roles = "HR")]
    public async Task<ActionResult<List<FeedbackResponseDto>>> GetHRFeedbackHistory(
        [FromQuery] int page = 1, 
        [FromQuery] int pageSize = 10)
    {
        try
        {
            var hrId = GetCurrentUserId();
            var feedbacks = await _feedbackService.GetHRFeedbackHistoryAsync(hrId, page, pageSize);
            
            return Ok(feedbacks);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error retrieving feedback history for HR");
            return StatusCode(500, new { error = "An error occurred while retrieving feedback history" });
        }
    }

    /// <summary>
    /// Generate AI assessment for an interview session
    /// </summary>
    [HttpPost("ai-assessment/{interviewSessionId}")]
    [Authorize(Roles = "Interviewer,HR,SuperAdmin")]
    public async Task<ActionResult<AIAssessment>> GenerateAIAssessment(Guid interviewSessionId)
    {
        try
        {
            var assessment = await _feedbackService.GenerateAIAssessmentAsync(interviewSessionId);
            return Ok(assessment);
        }
        catch (ArgumentException ex)
        {
            _logger.LogWarning("Invalid argument: {Message}", ex.Message);
            return NotFound(new { error = ex.Message });
        }
        catch (InvalidOperationException ex)
        {
            _logger.LogWarning("Invalid operation: {Message}", ex.Message);
            return BadRequest(new { error = ex.Message });
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error generating AI assessment for session {SessionId}", interviewSessionId);
            return StatusCode(500, new { error = "An error occurred while generating AI assessment" });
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
}