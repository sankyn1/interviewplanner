using InterviewApp.API.Attributes;
using InterviewApp.Core.DTOs;
using InterviewApp.Core.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using System.Security.Claims;

namespace InterviewApp.API.Controllers;

[ApiController]
[Route("api/[controller]")]
[Authorize]
public class AIController : ControllerBase
{
    private readonly IAIService _aiService;
    private readonly IAIConfigurationService _configurationService;
    private readonly ILogger<AIController> _logger;

    public AIController(
        IAIService aiService,
        IAIConfigurationService configurationService,
        ILogger<AIController> logger)
    {
        _aiService = aiService;
        _configurationService = configurationService;
        _logger = logger;
    }

    /// <summary>
    /// Generate interview questions based on candidate data
    /// </summary>
    [HttpPost("generate-questions")]
    [AuthorizeRoles("HR", "Interviewer")]
    public async Task<ActionResult<AIProviderResponse<List<GeneratedQuestion>>>> GenerateQuestions([FromBody] QuestionGenerationRequest request)
    {
        try
        {
            var userId = GetCurrentUserId();
            var response = await _aiService.GenerateQuestionsAsync(request, userId);
            
            if (!response.Success)
            {
                return BadRequest(response);
            }

            return Ok(response);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error generating questions");
            return StatusCode(500, new { message = "An error occurred while generating questions" });
        }
    }

    /// <summary>
    /// Generate follow-up questions based on interview context
    /// </summary>
    [HttpPost("generate-followup")]
    [AuthorizeRoles("HR", "Interviewer")]
    public async Task<ActionResult<AIProviderResponse<List<GeneratedQuestion>>>> GenerateFollowUpQuestions([FromBody] InterviewContext context)
    {
        try
        {
            var userId = GetCurrentUserId();
            var response = await _aiService.GenerateFollowUpQuestionsAsync(context, userId);
            
            if (!response.Success)
            {
                return BadRequest(response);
            }

            return Ok(response);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error generating follow-up questions");
            return StatusCode(500, new { message = "An error occurred while generating follow-up questions" });
        }
    }

    /// <summary>
    /// Assess candidate performance from interview transcription
    /// </summary>
    [HttpPost("assess-candidate")]
    [AuthorizeRoles("HR", "Interviewer")]
    public async Task<ActionResult<AIProviderResponse<AIAssessment>>> AssessCandidate([FromBody] CandidateAssessmentRequest request)
    {
        try
        {
            var userId = GetCurrentUserId();
            var response = await _aiService.AssessCandidateAsync(request.Transcription, request.Context, userId);
            
            if (!response.Success)
            {
                return BadRequest(response);
            }

            return Ok(response);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error assessing candidate");
            return StatusCode(500, new { message = "An error occurred while assessing candidate" });
        }
    }

    /// <summary>
    /// Get available AI providers
    /// </summary>
    [HttpGet("providers")]
    [AuthorizeRoles("SuperAdmin", "HR", "Interviewer")]
    public async Task<ActionResult<List<string>>> GetAvailableProviders()
    {
        try
        {
            var providers = await _aiService.GetAvailableProvidersAsync();
            return Ok(providers);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error getting available providers");
            return StatusCode(500, new { message = "An error occurred while getting available providers" });
        }
    }

    /// <summary>
    /// Check usage quota for current user
    /// </summary>
    [HttpGet("usage-quota/{provider}")]
    [AuthorizeRoles("HR", "Interviewer")]
    public async Task<ActionResult<bool>> CheckUsageQuota(string provider)
    {
        try
        {
            var userId = GetCurrentUserId();
            var hasQuota = await _aiService.CheckUsageQuotaAsync(userId, provider);
            return Ok(new { hasQuota, provider });
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error checking usage quota for provider {Provider}", provider);
            return StatusCode(500, new { message = "An error occurred while checking usage quota" });
        }
    }

    /// <summary>
    /// Get usage statistics
    /// </summary>
    [HttpGet("usage-stats")]
    [AuthorizeRoles("SuperAdmin", "HR", "Interviewer")]
    public async Task<ActionResult<AIUsageStats>> GetUsageStats(
        [FromQuery] string? provider = null,
        [FromQuery] DateTime? startDate = null,
        [FromQuery] DateTime? endDate = null)
    {
        try
        {
            var userId = GetCurrentUserId();
            
            // Super admins can see all stats, others only their own
            var userRole = User.FindFirst(ClaimTypes.Role)?.Value;
            var statsUserId = userRole == "SuperAdmin" ? (Guid?)null : userId;
            
            var stats = await _aiService.GetUsageStatsAsync(statsUserId, provider, startDate, endDate);
            return Ok(stats);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error getting usage stats");
            return StatusCode(500, new { message = "An error occurred while getting usage stats" });
        }
    }

    /// <summary>
    /// Configure AI provider (Super Admin only)
    /// </summary>
    [HttpPost("configure")]
    [AuthorizeSuperAdmin]
    public async Task<ActionResult<AIConfigurationDto>> ConfigureProvider([FromBody] AIConfigurationDto configuration)
    {
        try
        {
            var userId = GetCurrentUserId();
            configuration.CreatedBy = userId;
            
            var result = await _configurationService.SaveConfigurationAsync(configuration);
            return Ok(result);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error configuring AI provider {Provider}", configuration.ProviderName);
            return StatusCode(500, new { message = "An error occurred while configuring AI provider" });
        }
    }

    /// <summary>
    /// Get AI configurations (Super Admin only)
    /// </summary>
    [HttpGet("configurations")]
    [AuthorizeSuperAdmin]
    public async Task<ActionResult<List<AIConfigurationDto>>> GetConfigurations()
    {
        try
        {
            var configurations = await _configurationService.GetActiveConfigurationsAsync();
            
            // Remove sensitive API key data from response
            foreach (var config in configurations)
            {
                config.ApiKey = string.IsNullOrEmpty(config.ApiKey) ? "" : "***CONFIGURED***";
            }
            
            return Ok(configurations);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error getting AI configurations");
            return StatusCode(500, new { message = "An error occurred while getting AI configurations" });
        }
    }

    /// <summary>
    /// Validate API key for a provider (Super Admin only)
    /// </summary>
    [HttpPost("validate-key")]
    [AuthorizeSuperAdmin]
    public async Task<ActionResult<bool>> ValidateApiKey([FromBody] ApiKeyValidationRequest request)
    {
        try
        {
            var isValid = await _aiService.ValidateApiKeyAsync(request.Provider, request.ApiKey);
            return Ok(new { isValid, provider = request.Provider });
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error validating API key for provider {Provider}", request.Provider);
            return StatusCode(500, new { message = "An error occurred while validating API key" });
        }
    }

    /// <summary>
    /// Toggle AI configuration active status (Super Admin only)
    /// </summary>
    [HttpPut("configurations/{configurationId}/toggle")]
    [AuthorizeSuperAdmin]
    public async Task<ActionResult<bool>> ToggleConfiguration(Guid configurationId, [FromBody] ToggleConfigurationRequest request)
    {
        try
        {
            var result = await _configurationService.ToggleConfigurationAsync(configurationId, request.IsActive);
            return Ok(new { success = result, configurationId, isActive = request.IsActive });
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error toggling AI configuration {ConfigurationId}", configurationId);
            return StatusCode(500, new { message = "An error occurred while toggling AI configuration" });
        }
    }

    /// <summary>
    /// Delete AI configuration (Super Admin only)
    /// </summary>
    [HttpDelete("configurations/{configurationId}")]
    [AuthorizeSuperAdmin]
    public async Task<ActionResult<bool>> DeleteConfiguration(Guid configurationId)
    {
        try
        {
            var result = await _configurationService.DeleteConfigurationAsync(configurationId);
            return Ok(new { success = result, configurationId });
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error deleting AI configuration {ConfigurationId}", configurationId);
            return StatusCode(500, new { message = "An error occurred while deleting AI configuration" });
        }
    }

    private Guid GetCurrentUserId()
    {
        var userIdClaim = User.FindFirst(ClaimTypes.NameIdentifier)?.Value;
        if (string.IsNullOrEmpty(userIdClaim) || !Guid.TryParse(userIdClaim, out var userId))
        {
            throw new UnauthorizedAccessException("Invalid user ID");
        }
        return userId;
    }
}

// Request DTOs
public class CandidateAssessmentRequest
{
    public string Transcription { get; set; } = string.Empty;
    public AssessmentContext Context { get; set; } = new();
}

public class ApiKeyValidationRequest
{
    public string Provider { get; set; } = string.Empty;
    public string ApiKey { get; set; } = string.Empty;
}

public class ToggleConfigurationRequest
{
    public bool IsActive { get; set; }
}