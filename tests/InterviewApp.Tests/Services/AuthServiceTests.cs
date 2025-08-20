using InterviewApp.Core.DTOs;
using InterviewApp.Core.Entities;
using InterviewApp.Core.Interfaces;
using InterviewApp.Infrastructure.Data;
using InterviewApp.Infrastructure.Services;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Logging;
using Moq;
using Xunit;

namespace InterviewApp.Tests.Services;

public class AuthServiceTests : IDisposable
{
    private readonly ApplicationDbContext _context;
    private readonly Mock<UserManager<User>> _userManagerMock;
    private readonly Mock<IJwtService> _jwtServiceMock;
    private readonly Mock<IConfiguration> _configurationMock;
    private readonly Mock<ILogger<AuthService>> _loggerMock;
    private readonly AuthService _authService;

    public AuthServiceTests()
    {
        // Setup in-memory database
        var options = new DbContextOptionsBuilder<ApplicationDbContext>()
            .UseInMemoryDatabase(databaseName: Guid.NewGuid().ToString())
            .Options;
        _context = new ApplicationDbContext(options);

        // Setup mocks
        var userStoreMock = new Mock<IUserStore<User>>();
        _userManagerMock = new Mock<UserManager<User>>(userStoreMock.Object, null, null, null, null, null, null, null, null);
        _jwtServiceMock = new Mock<IJwtService>();
        _configurationMock = new Mock<IConfiguration>();
        _loggerMock = new Mock<ILogger<AuthService>>();

        // Setup configuration mock
        _configurationMock.Setup(c => c["JwtSettings:ExpirationInMinutes"]).Returns("60");
        _configurationMock.Setup(c => c["JwtSettings:RefreshTokenExpirationInDays"]).Returns("7");

        _authService = new AuthService(
            _userManagerMock.Object,
            _context,
            _jwtServiceMock.Object,
            _configurationMock.Object,
            _loggerMock.Object);
    }

    [Fact]
    public async Task LoginAsync_ValidCredentials_ReturnsAuthResult()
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

        var loginDto = new LoginDto
        {
            Email = "test@example.com",
            Password = "Password123!"
        };

        _userManagerMock.Setup(um => um.FindByEmailAsync(loginDto.Email))
            .ReturnsAsync(user);
        _userManagerMock.Setup(um => um.CheckPasswordAsync(user, loginDto.Password))
            .ReturnsAsync(true);
        _jwtServiceMock.Setup(js => js.GenerateAccessToken(user))
            .Returns("access-token");
        _jwtServiceMock.Setup(js => js.GenerateRefreshToken())
            .Returns("refresh-token");

        // Act
        var result = await _authService.LoginAsync(loginDto);

        // Assert
        Assert.NotNull(result);
        Assert.Equal("access-token", result.AccessToken);
        Assert.Equal("refresh-token", result.RefreshToken);
        Assert.Equal(user.Id, result.User.Id);
        Assert.Equal(user.Email, result.User.Email);
        Assert.Equal(user.Role.ToString(), result.User.Role);

        // Verify refresh token was saved
        var savedToken = await _context.RefreshTokens.FirstOrDefaultAsync(rt => rt.Token == "refresh-token");
        Assert.NotNull(savedToken);
        Assert.Equal(user.Id, savedToken.UserId);
    }

    [Fact]
    public async Task LoginAsync_InvalidEmail_ThrowsUnauthorizedAccessException()
    {
        // Arrange
        var loginDto = new LoginDto
        {
            Email = "nonexistent@example.com",
            Password = "Password123!"
        };

        _userManagerMock.Setup(um => um.FindByEmailAsync(loginDto.Email))
            .ReturnsAsync((User?)null);

        // Act & Assert
        await Assert.ThrowsAsync<UnauthorizedAccessException>(() => _authService.LoginAsync(loginDto));
    }

    [Fact]
    public async Task LoginAsync_InactiveUser_ThrowsUnauthorizedAccessException()
    {
        // Arrange
        var user = new User
        {
            Id = Guid.NewGuid(),
            Email = "test@example.com",
            IsActive = false
        };

        var loginDto = new LoginDto
        {
            Email = "test@example.com",
            Password = "Password123!"
        };

        _userManagerMock.Setup(um => um.FindByEmailAsync(loginDto.Email))
            .ReturnsAsync(user);

        // Act & Assert
        await Assert.ThrowsAsync<UnauthorizedAccessException>(() => _authService.LoginAsync(loginDto));
    }

    [Fact]
    public async Task LoginAsync_InvalidPassword_ThrowsUnauthorizedAccessException()
    {
        // Arrange
        var user = new User
        {
            Id = Guid.NewGuid(),
            Email = "test@example.com",
            IsActive = true
        };

        var loginDto = new LoginDto
        {
            Email = "test@example.com",
            Password = "WrongPassword"
        };

        _userManagerMock.Setup(um => um.FindByEmailAsync(loginDto.Email))
            .ReturnsAsync(user);
        _userManagerMock.Setup(um => um.CheckPasswordAsync(user, loginDto.Password))
            .ReturnsAsync(false);

        // Act & Assert
        await Assert.ThrowsAsync<UnauthorizedAccessException>(() => _authService.LoginAsync(loginDto));
    }

    [Fact]
    public async Task RefreshTokenAsync_ValidToken_ReturnsNewAuthResult()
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

        var refreshToken = new RefreshToken
        {
            Id = Guid.NewGuid(),
            Token = "valid-refresh-token",
            UserId = user.Id,
            User = user,
            ExpiresAt = DateTime.UtcNow.AddDays(7),
            IsRevoked = false
        };

        _context.RefreshTokens.Add(refreshToken);
        await _context.SaveChangesAsync();

        _jwtServiceMock.Setup(js => js.GenerateAccessToken(user))
            .Returns("new-access-token");
        _jwtServiceMock.Setup(js => js.GenerateRefreshToken())
            .Returns("new-refresh-token");

        // Act
        var result = await _authService.RefreshTokenAsync("valid-refresh-token");

        // Assert
        Assert.NotNull(result);
        Assert.Equal("new-access-token", result.AccessToken);
        Assert.Equal("new-refresh-token", result.RefreshToken);

        // Verify old token was revoked
        var oldToken = await _context.RefreshTokens.FindAsync(refreshToken.Id);
        Assert.NotNull(oldToken);
        Assert.True(oldToken.IsRevoked);

        // Verify new token was saved
        var newToken = await _context.RefreshTokens.FirstOrDefaultAsync(rt => rt.Token == "new-refresh-token");
        Assert.NotNull(newToken);
        Assert.Equal(user.Id, newToken.UserId);
    }

    [Fact]
    public async Task RefreshTokenAsync_InvalidToken_ThrowsUnauthorizedAccessException()
    {
        // Act & Assert
        await Assert.ThrowsAsync<UnauthorizedAccessException>(() => 
            _authService.RefreshTokenAsync("invalid-token"));
    }

    [Fact]
    public async Task RefreshTokenAsync_ExpiredToken_ThrowsUnauthorizedAccessException()
    {
        // Arrange
        var user = new User
        {
            Id = Guid.NewGuid(),
            Email = "test@example.com",
            IsActive = true
        };

        var expiredToken = new RefreshToken
        {
            Id = Guid.NewGuid(),
            Token = "expired-token",
            UserId = user.Id,
            User = user,
            ExpiresAt = DateTime.UtcNow.AddDays(-1), // Expired
            IsRevoked = false
        };

        _context.RefreshTokens.Add(expiredToken);
        await _context.SaveChangesAsync();

        // Act & Assert
        await Assert.ThrowsAsync<UnauthorizedAccessException>(() => 
            _authService.RefreshTokenAsync("expired-token"));
    }

    [Fact]
    public async Task GenerateGuestLinkAsync_ValidInterviewId_ReturnsGuestLink()
    {
        // Arrange
        var interview = new Interview
        {
            Id = Guid.NewGuid(),
            CandidateName = "Jane Smith",
            CandidateEmail = "jane@example.com",
            HRId = Guid.NewGuid(),
            InterviewerId = Guid.NewGuid(),
            RequiredTechnologies = new List<string> { "C#" },
            ExperienceLevel = ExperienceLevel.Mid,
            ScheduledAt = DateTime.UtcNow.AddDays(1),
            Status = InterviewStatus.Scheduled,
            CreatedAt = DateTime.UtcNow
        };

        _context.Interviews.Add(interview);
        await _context.SaveChangesAsync();

        _jwtServiceMock.Setup(js => js.GenerateGuestToken(interview.Id, interview.CandidateName, interview.CandidateEmail))
            .Returns("guest-token");

        // Act
        var result = await _authService.GenerateGuestLinkAsync(interview.Id);

        // Assert
        Assert.NotNull(result);
        Assert.Contains("guest-token", result.GuestLink);
        Assert.True(result.ExpiresAt > DateTime.UtcNow);

        // Verify guest token was saved
        var savedToken = await _context.GuestTokens.FirstOrDefaultAsync(gt => gt.Token == "guest-token");
        Assert.NotNull(savedToken);
        Assert.Equal(interview.Id, savedToken.InterviewId);
        Assert.Equal(interview.CandidateName, savedToken.CandidateName);
        Assert.Equal(interview.CandidateEmail, savedToken.CandidateEmail);
    }

    [Fact]
    public async Task GenerateGuestLinkAsync_InvalidInterviewId_ThrowsArgumentException()
    {
        // Arrange
        var nonExistentInterviewId = Guid.NewGuid();

        // Act & Assert
        await Assert.ThrowsAsync<ArgumentException>(() => 
            _authService.GenerateGuestLinkAsync(nonExistentInterviewId));
    }

    [Fact]
    public async Task ValidateGuestTokenAsync_ValidToken_ReturnsUserDto()
    {
        // Arrange
        var interview = new Interview
        {
            Id = Guid.NewGuid(),
            CandidateName = "Jane Smith",
            CandidateEmail = "jane@example.com",
            HRId = Guid.NewGuid(),
            InterviewerId = Guid.NewGuid(),
            RequiredTechnologies = new List<string> { "C#" },
            ExperienceLevel = ExperienceLevel.Mid,
            ScheduledAt = DateTime.UtcNow.AddDays(1),
            Status = InterviewStatus.Scheduled,
            CreatedAt = DateTime.UtcNow
        };

        var guestToken = new GuestToken
        {
            Id = Guid.NewGuid(),
            Token = "valid-guest-token",
            InterviewId = interview.Id,
            Interview = interview,
            CandidateName = "Jane Smith",
            CandidateEmail = "jane@example.com",
            ExpiresAt = DateTime.UtcNow.AddHours(24),
            IsUsed = false
        };

        _context.Interviews.Add(interview);
        _context.GuestTokens.Add(guestToken);
        await _context.SaveChangesAsync();

        _jwtServiceMock.Setup(js => js.ValidateToken("valid-guest-token"))
            .Returns(true);

        // Act
        var result = await _authService.ValidateGuestTokenAsync("valid-guest-token");

        // Assert
        Assert.NotNull(result);
        Assert.Equal("jane@example.com", result.Email);
        Assert.Equal("Jane", result.FirstName);
        Assert.Equal("Smith", result.LastName);
        Assert.Equal("Guest", result.Role);
        Assert.True(result.IsActive);

        // Verify token was marked as used
        var usedToken = await _context.GuestTokens.FindAsync(guestToken.Id);
        Assert.NotNull(usedToken);
        Assert.True(usedToken.IsUsed);
        Assert.NotNull(usedToken.UsedAt);
    }

    [Fact]
    public async Task ValidateGuestTokenAsync_InvalidToken_ReturnsNull()
    {
        // Act
        var result = await _authService.ValidateGuestTokenAsync("invalid-token");

        // Assert
        Assert.Null(result);
    }

    [Fact]
    public async Task RevokeTokenAsync_ValidToken_ReturnsTrue()
    {
        // Arrange
        var refreshToken = new RefreshToken
        {
            Id = Guid.NewGuid(),
            Token = "token-to-revoke",
            UserId = Guid.NewGuid(),
            ExpiresAt = DateTime.UtcNow.AddDays(7),
            IsRevoked = false
        };

        _context.RefreshTokens.Add(refreshToken);
        await _context.SaveChangesAsync();

        // Act
        var result = await _authService.RevokeTokenAsync("token-to-revoke");

        // Assert
        Assert.True(result);

        var revokedToken = await _context.RefreshTokens.FindAsync(refreshToken.Id);
        Assert.NotNull(revokedToken);
        Assert.True(revokedToken.IsRevoked);
        Assert.Equal("Manually revoked", revokedToken.RevokedReason);
    }

    [Fact]
    public async Task RevokeAllTokensAsync_ValidUserId_ReturnsTrue()
    {
        // Arrange
        var userId = Guid.NewGuid();
        var tokens = new[]
        {
            new RefreshToken { Id = Guid.NewGuid(), Token = "token1", UserId = userId, ExpiresAt = DateTime.UtcNow.AddDays(7), IsRevoked = false },
            new RefreshToken { Id = Guid.NewGuid(), Token = "token2", UserId = userId, ExpiresAt = DateTime.UtcNow.AddDays(7), IsRevoked = false },
            new RefreshToken { Id = Guid.NewGuid(), Token = "token3", UserId = Guid.NewGuid(), ExpiresAt = DateTime.UtcNow.AddDays(7), IsRevoked = false } // Different user
        };

        _context.RefreshTokens.AddRange(tokens);
        await _context.SaveChangesAsync();

        // Act
        var result = await _authService.RevokeAllTokensAsync(userId);

        // Assert
        Assert.True(result);

        var userTokens = await _context.RefreshTokens.Where(rt => rt.UserId == userId).ToListAsync();
        Assert.All(userTokens, token => Assert.True(token.IsRevoked));
        Assert.All(userTokens, token => Assert.Equal("All tokens revoked", token.RevokedReason));

        // Verify other user's token is not affected
        var otherUserToken = await _context.RefreshTokens.FirstAsync(rt => rt.UserId != userId);
        Assert.False(otherUserToken.IsRevoked);
    }

    public void Dispose()
    {
        _context.Dispose();
    }
}