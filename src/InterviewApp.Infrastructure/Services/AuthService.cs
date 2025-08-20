using InterviewApp.Core.DTOs;
using InterviewApp.Core.Entities;
using InterviewApp.Core.Interfaces;
using InterviewApp.Infrastructure.Data;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Logging;
using System.Security.Claims;

namespace InterviewApp.Infrastructure.Services;

public class AuthService : IAuthService
{
    private readonly UserManager<User> _userManager;
    private readonly ApplicationDbContext _context;
    private readonly IJwtService _jwtService;
    private readonly IConfiguration _configuration;
    private readonly ILogger<AuthService> _logger;
    private readonly int _refreshTokenExpirationDays;

    public AuthService(
        UserManager<User> userManager,
        ApplicationDbContext context,
        IJwtService jwtService,
        IConfiguration configuration,
        ILogger<AuthService> logger)
    {
        _userManager = userManager;
        _context = context;
        _jwtService = jwtService;
        _configuration = configuration;
        _logger = logger;
        _refreshTokenExpirationDays = int.Parse(_configuration["JwtSettings:RefreshTokenExpirationInDays"] ?? "7");
    }

    public async Task<AuthResultDto> LoginAsync(LoginDto loginDto)
    {
        try
        {
            var user = await _userManager.FindByEmailAsync(loginDto.Email);
            if (user == null || !user.IsActive)
            {
                _logger.LogWarning("Login attempt failed for email: {Email} - User not found or inactive", loginDto.Email);
                throw new UnauthorizedAccessException("Invalid email or password");
            }

            var isPasswordValid = await _userManager.CheckPasswordAsync(user, loginDto.Password);
            if (!isPasswordValid)
            {
                _logger.LogWarning("Login attempt failed for email: {Email} - Invalid password", loginDto.Email);
                throw new UnauthorizedAccessException("Invalid email or password");
            }

            // Generate tokens
            var accessToken = _jwtService.GenerateAccessToken(user);
            var refreshToken = _jwtService.GenerateRefreshToken();

            // Save refresh token to database
            var refreshTokenEntity = new RefreshToken
            {
                Token = refreshToken,
                UserId = user.Id,
                ExpiresAt = DateTime.UtcNow.AddDays(_refreshTokenExpirationDays)
            };

            _context.RefreshTokens.Add(refreshTokenEntity);
            await _context.SaveChangesAsync();

            _logger.LogInformation("User {UserId} logged in successfully", user.Id);

            return new AuthResultDto
            {
                AccessToken = accessToken,
                RefreshToken = refreshToken,
                ExpiresAt = DateTime.UtcNow.AddMinutes(int.Parse(_configuration["JwtSettings:ExpirationInMinutes"] ?? "60")),
                User = new UserDto
                {
                    Id = user.Id,
                    Email = user.Email ?? string.Empty,
                    FirstName = user.FirstName,
                    LastName = user.LastName,
                    Role = user.Role.ToString(),
                    IsActive = user.IsActive
                }
            };
        }
        catch (Exception ex) when (ex is not UnauthorizedAccessException)
        {
            _logger.LogError(ex, "Error occurred during login for email: {Email}", loginDto.Email);
            throw new InvalidOperationException("An error occurred during login");
        }
    }

    public async Task<AuthResultDto> RefreshTokenAsync(string refreshToken)
    {
        try
        {
            var storedToken = await _context.RefreshTokens
                .Include(rt => rt.User)
                .FirstOrDefaultAsync(rt => rt.Token == refreshToken && !rt.IsRevoked);

            if (storedToken == null || storedToken.ExpiresAt <= DateTime.UtcNow)
            {
                _logger.LogWarning("Refresh token validation failed - Token not found or expired");
                throw new UnauthorizedAccessException("Invalid or expired refresh token");
            }

            if (!storedToken.User.IsActive)
            {
                _logger.LogWarning("Refresh token validation failed - User {UserId} is inactive", storedToken.UserId);
                throw new UnauthorizedAccessException("User account is inactive");
            }

            // Generate new tokens
            var newAccessToken = _jwtService.GenerateAccessToken(storedToken.User);
            var newRefreshToken = _jwtService.GenerateRefreshToken();

            // Revoke old refresh token
            storedToken.IsRevoked = true;
            storedToken.RevokedReason = "Replaced by new token";

            // Create new refresh token
            var newRefreshTokenEntity = new RefreshToken
            {
                Token = newRefreshToken,
                UserId = storedToken.UserId,
                ExpiresAt = DateTime.UtcNow.AddDays(_refreshTokenExpirationDays)
            };

            _context.RefreshTokens.Add(newRefreshTokenEntity);
            await _context.SaveChangesAsync();

            _logger.LogInformation("Refresh token renewed for user {UserId}", storedToken.UserId);

            return new AuthResultDto
            {
                AccessToken = newAccessToken,
                RefreshToken = newRefreshToken,
                ExpiresAt = DateTime.UtcNow.AddMinutes(int.Parse(_configuration["JwtSettings:ExpirationInMinutes"] ?? "60")),
                User = new UserDto
                {
                    Id = storedToken.User.Id,
                    Email = storedToken.User.Email ?? string.Empty,
                    FirstName = storedToken.User.FirstName,
                    LastName = storedToken.User.LastName,
                    Role = storedToken.User.Role.ToString(),
                    IsActive = storedToken.User.IsActive
                }
            };
        }
        catch (Exception ex) when (ex is not UnauthorizedAccessException)
        {
            _logger.LogError(ex, "Error occurred during token refresh");
            throw new InvalidOperationException("An error occurred during token refresh");
        }
    }

    public async Task<bool> RevokeTokenAsync(string refreshToken)
    {
        try
        {
            var storedToken = await _context.RefreshTokens
                .FirstOrDefaultAsync(rt => rt.Token == refreshToken && !rt.IsRevoked);

            if (storedToken == null)
            {
                return false;
            }

            storedToken.IsRevoked = true;
            storedToken.RevokedReason = "Manually revoked";
            await _context.SaveChangesAsync();

            _logger.LogInformation("Refresh token revoked for user {UserId}", storedToken.UserId);
            return true;
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error occurred while revoking token");
            return false;
        }
    }

    public async Task<bool> RevokeAllTokensAsync(Guid userId)
    {
        try
        {
            var userTokens = await _context.RefreshTokens
                .Where(rt => rt.UserId == userId && !rt.IsRevoked)
                .ToListAsync();

            foreach (var token in userTokens)
            {
                token.IsRevoked = true;
                token.RevokedReason = "All tokens revoked";
            }

            await _context.SaveChangesAsync();

            _logger.LogInformation("All refresh tokens revoked for user {UserId}", userId);
            return true;
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error occurred while revoking all tokens for user {UserId}", userId);
            return false;
        }
    }

    public async Task<GuestLinkDto> GenerateGuestLinkAsync(Guid interviewId)
    {
        try
        {
            var interview = await _context.Interviews
                .FirstOrDefaultAsync(i => i.Id == interviewId);

            if (interview == null)
            {
                throw new ArgumentException("Interview not found", nameof(interviewId));
            }

            // Revoke any existing guest tokens for this interview
            var existingTokens = await _context.GuestTokens
                .Where(gt => gt.InterviewId == interviewId && !gt.IsUsed)
                .ToListAsync();

            _context.GuestTokens.RemoveRange(existingTokens);

            // Generate new guest token
            var guestToken = _jwtService.GenerateGuestToken(interviewId, interview.CandidateName, interview.CandidateEmail);
            var expiresAt = DateTime.UtcNow.AddHours(24);

            var guestTokenEntity = new GuestToken
            {
                Token = guestToken,
                InterviewId = interviewId,
                CandidateName = interview.CandidateName,
                CandidateEmail = interview.CandidateEmail,
                ExpiresAt = expiresAt
            };

            _context.GuestTokens.Add(guestTokenEntity);
            await _context.SaveChangesAsync();

            _logger.LogInformation("Guest link generated for interview {InterviewId}", interviewId);

            return new GuestLinkDto
            {
                GuestLink = $"/interview/guest?token={guestToken}",
                ExpiresAt = expiresAt
            };
        }
        catch (Exception ex) when (ex is not ArgumentException)
        {
            _logger.LogError(ex, "Error occurred while generating guest link for interview {InterviewId}", interviewId);
            throw new InvalidOperationException("An error occurred while generating guest link");
        }
    }

    public async Task<UserCandidateDto?> ValidateGuestTokenAsync(string token)
    {
        try
        {
            var guestToken = await _context.GuestTokens
                .Include(gt => gt.Interview)
                .FirstOrDefaultAsync(gt => gt.Token == token && !gt.IsUsed && gt.ExpiresAt > DateTime.UtcNow);

            if (guestToken == null)
            {
                _logger.LogWarning("Guest token validation failed - Token not found or expired");
                return null;
            }

            // Validate JWT token structure
            if (!_jwtService.ValidateToken(token))
            {
                _logger.LogWarning("Guest token validation failed - Invalid JWT structure");
                return null;
            }

            // Mark token as used
            guestToken.IsUsed = true;
            guestToken.UsedAt = DateTime.UtcNow;
            await _context.SaveChangesAsync();

            _logger.LogInformation("Guest token validated for interview {InterviewId}", guestToken.InterviewId);

            return new UserCandidateDto
            {
                Id = Guid.Empty, // Guest users don't have a real user ID
                Email = guestToken.CandidateEmail,
                FirstName = guestToken.CandidateName.Split(' ').FirstOrDefault() ?? string.Empty,
                LastName = string.Join(" ", guestToken.CandidateName.Split(' ').Skip(1)),
                Role = "Guest",
                IsActive = true,
                Guest_Token= token,
                Interview_Id = guestToken.InterviewId
            };
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error occurred while validating guest token");
            return null;
        }
    }

    public async Task<bool> LogoutAsync(Guid userId)
    {
        try
        {
            // Revoke all refresh tokens for the user
            return await RevokeAllTokensAsync(userId);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error occurred during logout for user {UserId}", userId);
            return false;
        }
    }
}