using InterviewApp.Core.DTOs;
using InterviewApp.Core.Entities;

namespace InterviewApp.Core.Interfaces;

public interface IUserManagementService
{
    /// <summary>
    /// Get paginated list of users with optional filtering
    /// </summary>
    Task<UsersPagedResultDto> GetUsersAsync(UserQueryDto query);

    /// <summary>
    /// Get user by ID
    /// </summary>
    Task<UserDetailsDto?> GetUserByIdAsync(Guid userId);

    /// <summary>
    /// Create a new user
    /// </summary>
    Task<UserDetailsDto> CreateUserAsync(CreateUserDto createUserDto);

    /// <summary>
    /// Update user information
    /// </summary>
    Task<UserDetailsDto> UpdateUserAsync(Guid userId, UpdateUserDto updateUserDto);

    /// <summary>
    /// Change user password
    /// </summary>
    Task<bool> ChangePasswordAsync(Guid userId, ChangePasswordDto changePasswordDto);

    /// <summary>
    /// Activate or deactivate user
    /// </summary>
    Task<bool> SetUserActivationAsync(Guid userId, bool isActive);

    /// <summary>
    /// Delete user (soft delete by deactivating)
    /// </summary>
    Task<bool> DeleteUserAsync(Guid userId);

    /// <summary>
    /// Check if user exists by email
    /// </summary>
    Task<bool> UserExistsByEmailAsync(string email);

    /// <summary>
    /// Get users by role
    /// </summary>
    Task<List<UserListDto>> GetUsersByRoleAsync(UserRole role);

    /// <summary>
    /// Validate user permissions for role assignment
    /// </summary>
    Task<bool> CanAssignRoleAsync(Guid currentUserId, UserRole targetRole);
}