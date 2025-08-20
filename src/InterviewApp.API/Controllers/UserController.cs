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
public class UserController : ControllerBase
{
    private readonly IUserManagementService _userManagementService;
    private readonly ILogger<UserController> _logger;

    public UserController(IUserManagementService userManagementService, ILogger<UserController> logger)
    {
        _userManagementService = userManagementService;
        _logger = logger;
    }

    /// <summary>
    /// Get paginated list of users with optional filtering
    /// </summary>
    [HttpGet]
    [Authorize(Roles = "SuperAdmin")]
    public async Task<ActionResult<UsersPagedResultDto>> GetUsers([FromQuery] UserQueryDto query)
    {
        try
        {
            var result = await _userManagementService.GetUsersAsync(query);
            return Ok(result);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error retrieving users");
            return StatusCode(500, new { message = "An error occurred while retrieving users" });
        }
    }

    /// <summary>
    /// Get user by ID
    /// </summary>
    [HttpGet("{userId:guid}")]
    [Authorize(Roles = "SuperAdmin")]
    public async Task<ActionResult<UserDetailsDto>> GetUser(Guid userId)
    {
        try
        {
            var user = await _userManagementService.GetUserByIdAsync(userId);
            if (user == null)
            {
                return NotFound(new { message = "User not found" });
            }
            return Ok(user);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error retrieving user {UserId}", userId);
            return StatusCode(500, new { message = "An error occurred while retrieving user" });
        }
    }

    /// <summary>
    /// Create a new user
    /// </summary>
    [HttpPost]
    [Authorize(Roles = "SuperAdmin")]
    public async Task<ActionResult<UserDetailsDto>> CreateUser([FromBody] CreateUserDto createUserDto)
    {
        try
        {
            var currentUserId = GetCurrentUserId();
            if (currentUserId == null)
            {
                return BadRequest(new { message = "Invalid user context" });
            }

            // Check if current user can assign the target role
            var canAssignRole = await _userManagementService.CanAssignRoleAsync(currentUserId.Value, createUserDto.Role);
            if (!canAssignRole)
            {
                return Forbid("You don't have permission to assign this role");
            }

            var user = await _userManagementService.CreateUserAsync(createUserDto);
            return CreatedAtAction(nameof(GetUser), new { userId = user.Id }, user);
        }
        catch (InvalidOperationException ex)
        {
            _logger.LogWarning("User creation failed: {Message}", ex.Message);
            return BadRequest(new { message = ex.Message });
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error creating user");
            return StatusCode(500, new { message = "An error occurred while creating user" });
        }
    }

    /// <summary>
    /// Update user information
    /// </summary>
    [HttpPut("{userId:guid}")]
    [Authorize(Roles = "SuperAdmin")]
    public async Task<ActionResult<UserDetailsDto>> UpdateUser(Guid userId, [FromBody] UpdateUserDto updateUserDto)
    {
        try
        {
            var currentUserId = GetCurrentUserId();
            if (currentUserId == null)
            {
                return BadRequest(new { message = "Invalid user context" });
            }

            // Check if current user can assign the target role
            var canAssignRole = await _userManagementService.CanAssignRoleAsync(currentUserId.Value, updateUserDto.Role);
            if (!canAssignRole)
            {
                return Forbid("You don't have permission to assign this role");
            }

            var user = await _userManagementService.UpdateUserAsync(userId, updateUserDto);
            return Ok(user);
        }
        catch (ArgumentException ex)
        {
            _logger.LogWarning("User update failed: {Message}", ex.Message);
            return NotFound(new { message = ex.Message });
        }
        catch (InvalidOperationException ex)
        {
            _logger.LogWarning("User update failed: {Message}", ex.Message);
            return BadRequest(new { message = ex.Message });
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error updating user {UserId}", userId);
            return StatusCode(500, new { message = "An error occurred while updating user" });
        }
    }

    /// <summary>
    /// Change user password
    /// </summary>
    [HttpPut("{userId:guid}/password")]
    [Authorize(Roles = "SuperAdmin")]
    public async Task<IActionResult> ChangePassword(Guid userId, [FromBody] ChangePasswordDto changePasswordDto)
    {
        try
        {
            var result = await _userManagementService.ChangePasswordAsync(userId, changePasswordDto);
            if (result)
            {
                return Ok(new { message = "Password changed successfully" });
            }
            return BadRequest(new { message = "Failed to change password" });
        }
        catch (ArgumentException ex)
        {
            _logger.LogWarning("Password change failed: {Message}", ex.Message);
            return NotFound(new { message = ex.Message });
        }
        catch (InvalidOperationException ex)
        {
            _logger.LogWarning("Password change failed: {Message}", ex.Message);
            return BadRequest(new { message = ex.Message });
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error changing password for user {UserId}", userId);
            return StatusCode(500, new { message = "An error occurred while changing password" });
        }
    }

    /// <summary>
    /// Activate or deactivate user
    /// </summary>
    [HttpPut("{userId:guid}/activation")]
    [Authorize(Roles = "SuperAdmin")]
    public async Task<IActionResult> SetUserActivation(Guid userId, [FromBody] UserActivationDto activationDto)
    {
        try
        {
            var result = await _userManagementService.SetUserActivationAsync(userId, activationDto.IsActive);
            if (result)
            {
                var action = activationDto.IsActive ? "activated" : "deactivated";
                return Ok(new { message = $"User {action} successfully" });
            }
            return BadRequest(new { message = "Failed to update user activation" });
        }
        catch (ArgumentException ex)
        {
            _logger.LogWarning("User activation update failed: {Message}", ex.Message);
            return NotFound(new { message = ex.Message });
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error updating user activation for user {UserId}", userId);
            return StatusCode(500, new { message = "An error occurred while updating user activation" });
        }
    }

    /// <summary>
    /// Delete user (soft delete by deactivating)
    /// </summary>
    [HttpDelete("{userId:guid}")]
    [Authorize(Roles = "SuperAdmin")]
    public async Task<IActionResult> DeleteUser(Guid userId)
    {
        try
        {
            var result = await _userManagementService.DeleteUserAsync(userId);
            if (result)
            {
                return Ok(new { message = "User deleted successfully" });
            }
            return BadRequest(new { message = "Failed to delete user" });
        }
        catch (ArgumentException ex)
        {
            _logger.LogWarning("User deletion failed: {Message}", ex.Message);
            return NotFound(new { message = ex.Message });
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error deleting user {UserId}", userId);
            return StatusCode(500, new { message = "An error occurred while deleting user" });
        }
    }

    /// <summary>
    /// Get users by role
    /// </summary>
    [HttpGet("by-role/{role}")]
    [Authorize(Roles = "SuperAdmin,HR")]
    public async Task<ActionResult<List<UserListDto>>> GetUsersByRole(UserRole role)
    {
        try
        {
            var users = await _userManagementService.GetUsersByRoleAsync(role);
            return Ok(users);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error retrieving users by role {Role}", role);
            return StatusCode(500, new { message = "An error occurred while retrieving users" });
        }
    }

    /// <summary>
    /// Get current user profile
    /// </summary>
    [HttpGet("profile")]
    public async Task<ActionResult<UserDetailsDto>> GetProfile()
    {
        try
        {
            var currentUserId = GetCurrentUserId();
            if (currentUserId == null)
            {
                return BadRequest(new { message = "Invalid user context" });
            }

            var user = await _userManagementService.GetUserByIdAsync(currentUserId.Value);
            if (user == null)
            {
                return NotFound(new { message = "User not found" });
            }
            return Ok(user);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error retrieving user profile");
            return StatusCode(500, new { message = "An error occurred while retrieving profile" });
        }
    }

    /// <summary>
    /// Update current user profile
    /// </summary>
    [HttpPut("profile")]
    public async Task<ActionResult<UserDetailsDto>> UpdateProfile([FromBody] UpdateUserDto updateUserDto)
    {
        try
        {
            var currentUserId = GetCurrentUserId();
            if (currentUserId == null)
            {
                return BadRequest(new { message = "Invalid user context" });
            }

            // Users can only update their own profile and cannot change their role
            var currentUser = await _userManagementService.GetUserByIdAsync(currentUserId.Value);
            if (currentUser == null)
            {
                return NotFound(new { message = "User not found" });
            }

            // Preserve the current role
            updateUserDto.Role = currentUser.Role;

            var user = await _userManagementService.UpdateUserAsync(currentUserId.Value, updateUserDto);
            return Ok(user);
        }
        catch (ArgumentException ex)
        {
            _logger.LogWarning("Profile update failed: {Message}", ex.Message);
            return NotFound(new { message = ex.Message });
        }
        catch (InvalidOperationException ex)
        {
            _logger.LogWarning("Profile update failed: {Message}", ex.Message);
            return BadRequest(new { message = ex.Message });
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error updating user profile");
            return StatusCode(500, new { message = "An error occurred while updating profile" });
        }
    }

    /// <summary>
    /// Change current user password
    /// </summary>
    [HttpPut("profile/password")]
    public async Task<IActionResult> ChangeOwnPassword([FromBody] ChangePasswordDto changePasswordDto)
    {
        try
        {
            var currentUserId = GetCurrentUserId();
            if (currentUserId == null)
            {
                return BadRequest(new { message = "Invalid user context" });
            }

            var result = await _userManagementService.ChangePasswordAsync(currentUserId.Value, changePasswordDto);
            if (result)
            {
                return Ok(new { message = "Password changed successfully" });
            }
            return BadRequest(new { message = "Failed to change password" });
        }
        catch (ArgumentException ex)
        {
            _logger.LogWarning("Password change failed: {Message}", ex.Message);
            return NotFound(new { message = ex.Message });
        }
        catch (InvalidOperationException ex)
        {
            _logger.LogWarning("Password change failed: {Message}", ex.Message);
            return BadRequest(new { message = ex.Message });
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error changing own password");
            return StatusCode(500, new { message = "An error occurred while changing password" });
        }
    }

    private Guid? GetCurrentUserId()
    {
        var userIdClaim = User.FindFirst(ClaimTypes.NameIdentifier)?.Value;
        return Guid.TryParse(userIdClaim, out var userId) ? userId : null;
    }
}