using InterviewApp.Core.Entities;
using InterviewApp.Infrastructure.Services;
using Microsoft.Extensions.Configuration;
using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using Xunit;

namespace InterviewApp.Tests.Services;

public class JwtServiceTests
{
    private readonly JwtService _jwtService;
    private readonly IConfiguration _configuration;

    public JwtServiceTests()
    {
        var configurationBuilder = new ConfigurationBuilder()
            .AddInMemoryCollection(new Dictionary<string, string?>
            {
                ["JwtSettings:SecretKey"] = "TestSecretKeyThatIsAtLeast32CharactersLong!",
                ["JwtSettings:Issuer"] = "TestIssuer",
                ["JwtSettings:Audience"] = "TestAudience",
                ["JwtSettings:ExpirationInMinutes"] = "60"
            });

        _configuration = configurationBuilder.Build();
        _jwtService = new JwtService(_configuration);
    }

    [Fact]
    public void GenerateAccessToken_ValidUser_ReturnsValidToken()
    {
        // Arrange
        var user = new User
        {
            Id = Guid.NewGuid(),
            Email = "test@example.com",
            FirstName = "John",
            LastName = "Doe",
            Role = UserRole.HR,
            IsActive = true
        };

        // Act
        var token = _jwtService.GenerateAccessToken(user);

        // Assert
        Assert.NotNull(token);
        Assert.NotEmpty(token);

        var tokenHandler = new JwtSecurityTokenHandler();
        var jwtToken = tokenHandler.ReadJwtToken(token);

        Assert.Equal("TestIssuer", jwtToken.Issuer);
        Assert.Contains(jwtToken.Audiences, a => a == "TestAudience");
        
        // Use the actual claim types that JWT uses
        var nameIdentifierClaim = jwtToken.Claims.FirstOrDefault(c => c.Type == "nameid");
        var emailClaim = jwtToken.Claims.FirstOrDefault(c => c.Type == "email");
        var roleClaim = jwtToken.Claims.FirstOrDefault(c => c.Type == "role");
        
        Assert.NotNull(nameIdentifierClaim);
        Assert.NotNull(emailClaim);
        Assert.NotNull(roleClaim);
        
        Assert.Equal(user.Id.ToString(), nameIdentifierClaim.Value);
        Assert.Equal(user.Email, emailClaim.Value);
        Assert.Equal(user.Role.ToString(), roleClaim.Value);
    }

    [Fact]
    public void GenerateRefreshToken_ReturnsValidBase64String()
    {
        // Act
        var refreshToken = _jwtService.GenerateRefreshToken();

        // Assert
        Assert.NotNull(refreshToken);
        Assert.NotEmpty(refreshToken);
        
        // Should be valid base64
        var bytes = Convert.FromBase64String(refreshToken);
        Assert.Equal(64, bytes.Length);
    }

    [Fact]
    public void GenerateGuestToken_ValidParameters_ReturnsValidToken()
    {
        // Arrange
        var interviewId = Guid.NewGuid();
        var candidateName = "Jane Smith";
        var candidateEmail = "jane@example.com";

        // Act
        var token = _jwtService.GenerateGuestToken(interviewId, candidateName, candidateEmail);

        // Assert
        Assert.NotNull(token);
        Assert.NotEmpty(token);

        var tokenHandler = new JwtSecurityTokenHandler();
        var jwtToken = tokenHandler.ReadJwtToken(token);

        Assert.Equal("TestIssuer", jwtToken.Issuer);
        Assert.Contains(jwtToken.Audiences, a => a == "TestAudience");
        Assert.Equal(interviewId.ToString(), jwtToken.Claims.FirstOrDefault(c => c.Type == "interviewId")?.Value);
        Assert.Equal(candidateName, jwtToken.Claims.FirstOrDefault(c => c.Type == "candidateName")?.Value);
        Assert.Equal(candidateEmail, jwtToken.Claims.FirstOrDefault(c => c.Type == "candidateEmail")?.Value);
        Assert.Equal("guest", jwtToken.Claims.FirstOrDefault(c => c.Type == "tokenType")?.Value);
        Assert.Equal("Guest", jwtToken.Claims.FirstOrDefault(c => c.Type == "role")?.Value);
    }

    [Fact]
    public void ValidateToken_ValidToken_ReturnsTrue()
    {
        // Arrange
        var user = new User
        {
            Id = Guid.NewGuid(),
            Email = "test@example.com",
            FirstName = "John",
            LastName = "Doe",
            Role = UserRole.HR,
            IsActive = true
        };
        var token = _jwtService.GenerateAccessToken(user);

        // Act
        var isValid = _jwtService.ValidateToken(token);

        // Assert
        Assert.True(isValid);
    }

    [Fact]
    public void ValidateToken_InvalidToken_ReturnsFalse()
    {
        // Arrange
        var invalidToken = "invalid.token.here";

        // Act
        var isValid = _jwtService.ValidateToken(invalidToken);

        // Assert
        Assert.False(isValid);
    }

    [Fact]
    public void GetPrincipalFromExpiredToken_ValidTokenStructure_ReturnsPrincipal()
    {
        // Arrange
        var user = new User
        {
            Id = Guid.NewGuid(),
            Email = "test@example.com",
            FirstName = "John",
            LastName = "Doe",
            Role = UserRole.HR,
            IsActive = true
        };
        var token = _jwtService.GenerateAccessToken(user);

        // Act
        var principal = _jwtService.GetPrincipalFromExpiredToken(token);

        // Assert
        Assert.NotNull(principal);
        Assert.Equal(user.Id.ToString(), principal.FindFirst(ClaimTypes.NameIdentifier)?.Value);
        Assert.Equal(user.Email, principal.FindFirst(ClaimTypes.Email)?.Value);
        Assert.Equal(user.Role.ToString(), principal.FindFirst(ClaimTypes.Role)?.Value);
    }

    [Fact]
    public void GetPrincipalFromExpiredToken_InvalidToken_ReturnsNull()
    {
        // Arrange
        var invalidToken = "invalid.token.here";

        // Act
        var principal = _jwtService.GetPrincipalFromExpiredToken(invalidToken);

        // Assert
        Assert.Null(principal);
    }

    [Theory]
    [InlineData(UserRole.SuperAdmin)]
    [InlineData(UserRole.HR)]
    [InlineData(UserRole.Interviewer)]
    public void GenerateAccessToken_DifferentRoles_ContainsCorrectRole(UserRole role)
    {
        // Arrange
        var user = new User
        {
            Id = Guid.NewGuid(),
            Email = "test@example.com",
            FirstName = "John",
            LastName = "Doe",
            Role = role,
            IsActive = true
        };

        // Act
        var token = _jwtService.GenerateAccessToken(user);

        // Assert
        var tokenHandler = new JwtSecurityTokenHandler();
        var jwtToken = tokenHandler.ReadJwtToken(token);
        var roleClaim = jwtToken.Claims.FirstOrDefault(c => c.Type == "role")?.Value;

        Assert.Equal(role.ToString(), roleClaim);
    }
}