using InterviewApp.Core.Entities;
using System.Security.Claims;

namespace InterviewApp.Core.Interfaces;

public interface IJwtService
{
    string GenerateAccessToken(User user);
    string GenerateRefreshToken();
    string GenerateGuestToken(Guid interviewId, string candidateName, string candidateEmail);
    ClaimsPrincipal? GetPrincipalFromExpiredToken(string token);
    bool ValidateToken(string token);
}