using InterviewApp.Core.DTOs;

namespace InterviewApp.Core.Interfaces;

public interface IAuthService
{
    Task<AuthResultDto> LoginAsync(LoginDto loginDto);
    Task<AuthResultDto> RefreshTokenAsync(string refreshToken);
    Task<bool> RevokeTokenAsync(string refreshToken);
    Task<bool> RevokeAllTokensAsync(Guid userId);
    Task<GuestLinkDto> GenerateGuestLinkAsync(Guid interviewId);
    Task<UserCandidateDto?> ValidateGuestTokenAsync(string token);
    Task<bool> LogoutAsync(Guid userId);
}