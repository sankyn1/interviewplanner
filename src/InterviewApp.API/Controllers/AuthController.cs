using InterviewApp.Core.DTOs;
using InterviewApp.Core.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using System.Security.Claims;

namespace InterviewApp.API.Controllers;

[ApiController]
[Route("api/[controller]")]
public class AuthController : ControllerBase
{
    private readonly IAuthService _authService;
    private readonly ILogger<AuthController> _logger;

    public AuthController(IAuthService authService, ILogger<AuthController> logger)
    {
        _authService = authService;
        _logger = logger;
    }

    /// <summary>
    /// Authenticate user and return JWT tokens
    /// </summary>
    [HttpPost("login")]
    public async Task<ActionResult<AuthResultDto>> Login([FromBody] LoginDto loginDto)
    {
        try
        {
            var result = await _authService.LoginAsync(loginDto);
            return Ok(result);
        }
        catch (UnauthorizedAccessException ex)
        {
            _logger.LogWarning("Login failed for {Email}: {Message}", loginDto.Email, ex.Message);
            return Unauthorized(new { message = "Invalid email or password" });
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error during login for {Email}", loginDto.Email);
            return StatusCode(500, new { message = "An error occurred during login" });
        }
    }

    /// <summary>
    /// Refresh access token using refresh token
    /// </summary>
    [HttpPost("refresh")]
    public async Task<ActionResult<AuthResultDto>> RefreshToken([FromBody] RefreshTokenDto refreshTokenDto)
    {
        try
        {
            var result = await _authService.RefreshTokenAsync(refreshTokenDto.RefreshToken);
            return Ok(result);
        }
        catch (UnauthorizedAccessException ex)
        {
            _logger.LogWarning("Token refresh failed: {Message}", ex.Message);
            return Unauthorized(new { message = "Invalid or expired refresh token" });
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error during token refresh");
            return StatusCode(500, new { message = "An error occurred during token refresh" });
        }
    }

    /// <summary>
    /// Revoke a specific refresh token
    /// </summary>
    [HttpPost("revoke")]
    [Authorize]
    public async Task<IActionResult> RevokeToken([FromBody] RefreshTokenDto refreshTokenDto)
    {
        try
        {
            var result = await _authService.RevokeTokenAsync(refreshTokenDto.RefreshToken);
            if (result)
            {
                return Ok(new { message = "Token revoked successfully" });
            }
            return BadRequest(new { message = "Token not found or already revoked" });
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error during token revocation");
            return StatusCode(500, new { message = "An error occurred during token revocation" });
        }
    }

    /// <summary>
    /// Logout user and revoke all refresh tokens
    /// </summary>
    [HttpPost("logout")]
    [Authorize]
    public async Task<IActionResult> Logout()
    {
        try
        {
            var userIdClaim = User.FindFirst(ClaimTypes.NameIdentifier)?.Value;
            if (string.IsNullOrEmpty(userIdClaim) || !Guid.TryParse(userIdClaim, out var userId))
            {
                return BadRequest(new { message = "Invalid user context" });
            }

            var result = await _authService.LogoutAsync(userId);
            if (result)
            {
                return Ok(new { message = "Logged out successfully" });
            }
            return StatusCode(500, new { message = "An error occurred during logout" });
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error during logout");
            return StatusCode(500, new { message = "An error occurred during logout" });
        }
    }

    /// <summary>
    /// Generate guest access link for candidate
    /// </summary>
    [HttpPost("guest-link/{interviewId:guid}")]
    [Authorize(Roles = "HR,SuperAdmin")]
    public async Task<ActionResult<GuestLinkDto>> GenerateGuestLink(Guid interviewId)
    {
        try
        {
            var result = await _authService.GenerateGuestLinkAsync(interviewId);
            return Ok(result);
        }
        catch (ArgumentException ex)
        {
            _logger.LogWarning("Guest link generation failed for interview {InterviewId}: {Message}", interviewId, ex.Message);
            return NotFound(new { message = "Interview not found" });
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error generating guest link for interview {InterviewId}", interviewId);
            return StatusCode(500, new { message = "An error occurred while generating guest link" });
        }
    }

    /// <summary>
    /// Validate guest token and return candidate information
    /// </summary>
    [HttpPost("guest-access")]
    public async Task<ActionResult<UserCandidateDto>> ValidateGuestAccess([FromBody] GuestAccessDto guestAccessDto)
    {
        try
        {
            var result = await _authService.ValidateGuestTokenAsync(guestAccessDto.Token);
            if (result == null)
            {
                return Unauthorized(new { message = "Invalid or expired guest token" });
            }
            return Ok(result);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error validating guest access");
            return StatusCode(500, new { message = "An error occurred while validating guest access" });
        }
    }

    /// <summary>
    /// Get current user information
    /// </summary>
    [HttpGet("me")]
    [Authorize]
    public IActionResult GetCurrentUser()
    {
        try
        {
            var userIdClaim = User.FindFirst(ClaimTypes.NameIdentifier)?.Value;
            var emailClaim = User.FindFirst(ClaimTypes.Email)?.Value;
            var roleClaim = User.FindFirst(ClaimTypes.Role)?.Value;
            var firstNameClaim = User.FindFirst("firstName")?.Value;
            var lastNameClaim = User.FindFirst("lastName")?.Value;
            var isActiveClaim = User.FindFirst("isActive")?.Value;

            if (string.IsNullOrEmpty(userIdClaim) || !Guid.TryParse(userIdClaim, out var userId))
            {
                return BadRequest(new { message = "Invalid user context" });
            }

            var userDto = new UserDto
            {
                Id = userId,
                Email = emailClaim ?? string.Empty,
                FirstName = firstNameClaim ?? string.Empty,
                LastName = lastNameClaim ?? string.Empty,
                Role = roleClaim ?? string.Empty,
                IsActive = bool.TryParse(isActiveClaim, out var active) && active
            };

            return Ok(userDto);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error getting current user information");
            return StatusCode(500, new { message = "An error occurred while getting user information" });
        }
    }
}