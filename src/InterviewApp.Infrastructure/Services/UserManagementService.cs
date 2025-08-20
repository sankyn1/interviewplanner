using InterviewApp.Core.DTOs;
using InterviewApp.Core.Entities;
using InterviewApp.Core.Interfaces;
using InterviewApp.Infrastructure.Data;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;

namespace InterviewApp.Infrastructure.Services;

public class UserManagementService : IUserManagementService
{
    private readonly ApplicationDbContext _context;
    private readonly UserManager<User> _userManager;
    private readonly ILogger<UserManagementService> _logger;

    public UserManagementService(
        ApplicationDbContext context,
        UserManager<User> userManager,
        ILogger<UserManagementService> logger)
    {
        _context = context;
        _userManager = userManager;
        _logger = logger;
    }

    public async Task<UsersPagedResultDto> GetUsersAsync(UserQueryDto query)
    {
        try
        {
            var usersQuery = _context.Users.AsQueryable();

            // Apply filters
            if (!string.IsNullOrWhiteSpace(query.Search))
            {
                var searchTerm = query.Search.ToLower();
                usersQuery = usersQuery.Where(u =>
                    u.FirstName.ToLower().Contains(searchTerm) ||
                    u.LastName.ToLower().Contains(searchTerm) ||
                    u.Email!.ToLower().Contains(searchTerm));
            }

            if (query.Role.HasValue)
            {
                usersQuery = usersQuery.Where(u => u.Role == query.Role.Value);
            }

            if (query.IsActive.HasValue)
            {
                usersQuery = usersQuery.Where(u => u.IsActive == query.IsActive.Value);
            }

            // Apply sorting
            usersQuery = query.SortBy.ToLower() switch
            {
                "firstname" => query.SortDirection.ToLower() == "desc"
                    ? usersQuery.OrderByDescending(u => u.FirstName)
                    : usersQuery.OrderBy(u => u.FirstName),
                "lastname" => query.SortDirection.ToLower() == "desc"
                    ? usersQuery.OrderByDescending(u => u.LastName)
                    : usersQuery.OrderBy(u => u.LastName),
                "email" => query.SortDirection.ToLower() == "desc"
                    ? usersQuery.OrderByDescending(u => u.Email)
                    : usersQuery.OrderBy(u => u.Email),
                "role" => query.SortDirection.ToLower() == "desc"
                    ? usersQuery.OrderByDescending(u => u.Role)
                    : usersQuery.OrderBy(u => u.Role),
                "isactive" => query.SortDirection.ToLower() == "desc"
                    ? usersQuery.OrderByDescending(u => u.IsActive)
                    : usersQuery.OrderBy(u => u.IsActive),
                _ => query.SortDirection.ToLower() == "desc"
                    ? usersQuery.OrderByDescending(u => u.CreatedAt)
                    : usersQuery.OrderBy(u => u.CreatedAt)
            };

            var totalCount = await usersQuery.CountAsync();

            // Apply pagination
            var users = await usersQuery
                .Skip((query.PageNumber - 1) * query.PageSize)
                .Take(query.PageSize)
                .Select(u => new UserListDto
                {
                    Id = u.Id,
                    Email = u.Email!,
                    FirstName = u.FirstName,
                    LastName = u.LastName,
                    Role = u.Role,
                    IsActive = u.IsActive,
                    CreatedAt = u.CreatedAt,
                    UpdatedAt = u.UpdatedAt
                })
                .ToListAsync();

            return new UsersPagedResultDto
            {
                Users = users,
                TotalCount = totalCount,
                PageNumber = query.PageNumber,
                PageSize = query.PageSize
            };
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error retrieving users with query: {@Query}", query);
            throw;
        }
    }

    public async Task<UserDetailsDto?> GetUserByIdAsync(Guid userId)
    {
        try
        {
            var user = await _context.Users
                .Where(u => u.Id == userId)
                .Select(u => new UserDetailsDto
                {
                    Id = u.Id,
                    Email = u.Email!,
                    FirstName = u.FirstName,
                    LastName = u.LastName,
                    Role = u.Role,
                    IsActive = u.IsActive,
                    CreatedAt = u.CreatedAt,
                    UpdatedAt = u.UpdatedAt,
                    PhoneNumber = u.PhoneNumber ?? string.Empty,
                    EmailConfirmed = u.EmailConfirmed
                })
                .FirstOrDefaultAsync();

            return user;
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error retrieving user with ID: {UserId}", userId);
            throw;
        }
    }

    public async Task<UserDetailsDto> CreateUserAsync(CreateUserDto createUserDto)
    {
        try
        {
            // Check if user already exists
            if (await UserExistsByEmailAsync(createUserDto.Email))
            {
                throw new InvalidOperationException($"User with email {createUserDto.Email} already exists");
            }

            var user = new User
            {
                Id = Guid.NewGuid(),
                Email = createUserDto.Email,
                UserName = createUserDto.Email,
                FirstName = createUserDto.FirstName,
                LastName = createUserDto.LastName,
                Role = createUserDto.Role,
                IsActive = true,
                CreatedAt = DateTime.UtcNow,
                UpdatedAt = DateTime.UtcNow,
                EmailConfirmed = true // Auto-confirm for admin-created users
            };

            var result = await _userManager.CreateAsync(user, createUserDto.Password);
            if (!result.Succeeded)
            {
                var errors = string.Join(", ", result.Errors.Select(e => e.Description));
                throw new InvalidOperationException($"Failed to create user: {errors}");
            }

            _logger.LogInformation("User created successfully: {Email} with role {Role}", user.Email, user.Role);

            return new UserDetailsDto
            {
                Id = user.Id,
                Email = user.Email,
                FirstName = user.FirstName,
                LastName = user.LastName,
                Role = user.Role,
                IsActive = user.IsActive,
                CreatedAt = user.CreatedAt,
                UpdatedAt = user.UpdatedAt,
                PhoneNumber = user.PhoneNumber ?? string.Empty,
                EmailConfirmed = user.EmailConfirmed
            };
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error creating user: {@CreateUserDto}", createUserDto);
            throw;
        }
    }

    public async Task<UserDetailsDto> UpdateUserAsync(Guid userId, UpdateUserDto updateUserDto)
    {
        try
        {
            var user = await _userManager.FindByIdAsync(userId.ToString());
            if (user == null)
            {
                throw new ArgumentException($"User with ID {userId} not found");
            }

            // Check if email is being changed and if it already exists
            if (user.Email != updateUserDto.Email && await UserExistsByEmailAsync(updateUserDto.Email))
            {
                throw new InvalidOperationException($"User with email {updateUserDto.Email} already exists");
            }

            user.Email = updateUserDto.Email;
            user.UserName = updateUserDto.Email;
            user.FirstName = updateUserDto.FirstName;
            user.LastName = updateUserDto.LastName;
            user.Role = updateUserDto.Role;
            user.UpdatedAt = DateTime.UtcNow;

            var result = await _userManager.UpdateAsync(user);
            if (!result.Succeeded)
            {
                var errors = string.Join(", ", result.Errors.Select(e => e.Description));
                throw new InvalidOperationException($"Failed to update user: {errors}");
            }

            _logger.LogInformation("User updated successfully: {UserId}", userId);

            return new UserDetailsDto
            {
                Id = user.Id,
                Email = user.Email,
                FirstName = user.FirstName,
                LastName = user.LastName,
                Role = user.Role,
                IsActive = user.IsActive,
                CreatedAt = user.CreatedAt,
                UpdatedAt = user.UpdatedAt,
                PhoneNumber = user.PhoneNumber ?? string.Empty,
                EmailConfirmed = user.EmailConfirmed
            };
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error updating user {UserId}: {@UpdateUserDto}", userId, updateUserDto);
            throw;
        }
    }

    public async Task<bool> ChangePasswordAsync(Guid userId, ChangePasswordDto changePasswordDto)
    {
        try
        {
            var user = await _userManager.FindByIdAsync(userId.ToString());
            if (user == null)
            {
                throw new ArgumentException($"User with ID {userId} not found");
            }

            var token = await _userManager.GeneratePasswordResetTokenAsync(user);
            var result = await _userManager.ResetPasswordAsync(user, token, changePasswordDto.NewPassword);

            if (!result.Succeeded)
            {
                var errors = string.Join(", ", result.Errors.Select(e => e.Description));
                throw new InvalidOperationException($"Failed to change password: {errors}");
            }

            user.UpdatedAt = DateTime.UtcNow;
            await _userManager.UpdateAsync(user);

            _logger.LogInformation("Password changed successfully for user: {UserId}", userId);
            return true;
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error changing password for user: {UserId}", userId);
            throw;
        }
    }

    public async Task<bool> SetUserActivationAsync(Guid userId, bool isActive)
    {
        try
        {
            var user = await _userManager.FindByIdAsync(userId.ToString());
            if (user == null)
            {
                throw new ArgumentException($"User with ID {userId} not found");
            }

            user.IsActive = isActive;
            user.UpdatedAt = DateTime.UtcNow;

            var result = await _userManager.UpdateAsync(user);
            if (!result.Succeeded)
            {
                var errors = string.Join(", ", result.Errors.Select(e => e.Description));
                throw new InvalidOperationException($"Failed to update user activation: {errors}");
            }

            _logger.LogInformation("User activation updated: {UserId} - Active: {IsActive}", userId, isActive);
            return true;
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error updating user activation for user: {UserId}", userId);
            throw;
        }
    }

    public async Task<bool> DeleteUserAsync(Guid userId)
    {
        try
        {
            // Soft delete by deactivating the user
            return await SetUserActivationAsync(userId, false);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error deleting user: {UserId}", userId);
            throw;
        }
    }

    public async Task<bool> UserExistsByEmailAsync(string email)
    {
        try
        {
            return await _context.Users.AnyAsync(u => u.Email == email);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error checking if user exists by email: {Email}", email);
            throw;
        }
    }

    public async Task<List<UserListDto>> GetUsersByRoleAsync(UserRole role)
    {
        try
        {
            return await _context.Users
                .Where(u => u.Role == role && u.IsActive)
                .Select(u => new UserListDto
                {
                    Id = u.Id,
                    Email = u.Email!,
                    FirstName = u.FirstName,
                    LastName = u.LastName,
                    Role = u.Role,
                    IsActive = u.IsActive,
                    CreatedAt = u.CreatedAt,
                    UpdatedAt = u.UpdatedAt
                })
                .OrderBy(u => u.FirstName)
                .ThenBy(u => u.LastName)
                .ToListAsync();
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error retrieving users by role: {Role}", role);
            throw;
        }
    }

    public async Task<bool> CanAssignRoleAsync(Guid currentUserId, UserRole targetRole)
    {
        try
        {
            var currentUser = await _context.Users.FindAsync(currentUserId);
            if (currentUser == null || !currentUser.IsActive)
            {
                return false;
            }

            // Only SuperAdmin can assign SuperAdmin role
            if (targetRole == UserRole.SuperAdmin && currentUser.Role != UserRole.SuperAdmin)
            {
                return false;
            }

            // SuperAdmin can assign any role
            if (currentUser.Role == UserRole.SuperAdmin)
            {
                return true;
            }

            // HR and Interviewer cannot assign roles
            return false;
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error checking role assignment permissions for user: {UserId}", currentUserId);
            throw;
        }
    }
}