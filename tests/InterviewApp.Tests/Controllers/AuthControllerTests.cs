using InterviewApp.API.Controllers;
using InterviewApp.Core.DTOs;
using InterviewApp.Core.Interfaces;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.Logging;
using Moq;
using System.Security.Claims;
using Xunit;

namespace InterviewApp.Tests.Controllers;

public class AuthControllerTests
{
    private readonly Mock<IAuthService> _authServiceMock;
    private readonly Mock<ILogger<AuthController>> _loggerMock;
    private readonly AuthController _controller;

    public AuthControllerTests()
    {
        _authServiceMock = new Mock<IAuthService>();
        _loggerMock = new Mock<ILogger<AuthController>>();
        _controller = new AuthController(_authServiceMock.Object, _loggerMock.Object);
    }

    [Fact]
    public async Task Login_ValidCredentials_ReturnsOkWithAuthResult()
    {
        // Arrange
        var loginDto = new LoginDto
        {
            Email = "test@example.com",
            Password = "Password123!"
        };

        var authResult = new AuthResultDto
        {
            AccessToken = "access-token",
            RefreshToken = "refresh-token",
            ExpiresAt = DateTime.UtcNow.AddHours(1),
            User = new UserDto
            {
                Id = Guid.NewGuid(),
                Email = "test@example.com",
                FirstName = "John",
                LastName = "Doe",
                Role = "HR",
                IsActive = true
            }
        };

        _authServiceMock.Setup(s => s.LoginAsync(loginDto))
            .ReturnsAsync(authResult);

        // Act
        var result = await _controller.Login(loginDto);

        // Assert
        var okResult = Assert.IsType<OkObjectResult>(result.Result);
        var returnedAuthResult = Assert.IsType<AuthResultDto>(okResult.Value);
        Assert.Equal(authResult.AccessToken, returnedAuthResult.AccessToken);
        Assert.Equal(authResult.RefreshToken, returnedAuthResult.RefreshToken);
    }

    [Fact]
    public async Task Login_InvalidCredentials_ReturnsUnauthorized()
    {
        // Arrange
        var loginDto = new LoginDto
        {
            Email = "test@example.com",
            Password = "WrongPassword"
        };

        _authServiceMock.Setup(s => s.LoginAsync(loginDto))
            .ThrowsAsync(new UnauthorizedAccessException("Invalid email or password"));

        // Act
        var result = await _controller.Login(loginDto);

        // Assert
        var unauthorizedResult = Assert.IsType<UnauthorizedObjectResult>(result.Result);
        var response = unauthorizedResult.Value;
        Assert.NotNull(response);
    }

    [Fact]
    public async Task RefreshToken_ValidToken_ReturnsOkWithNewAuthResult()
    {
        // Arrange
        var refreshTokenDto = new RefreshTokenDto
        {
            RefreshToken = "valid-refresh-token"
        };

        var authResult = new AuthResultDto
        {
            AccessToken = "new-access-token",
            RefreshToken = "new-refresh-token",
            ExpiresAt = DateTime.UtcNow.AddHours(1),
            User = new UserDto
            {
                Id = Guid.NewGuid(),
                Email = "test@example.com",
                FirstName = "John",
                LastName = "Doe",
                Role = "HR",
                IsActive = true
            }
        };

        _authServiceMock.Setup(s => s.RefreshTokenAsync(refreshTokenDto.RefreshToken))
            .ReturnsAsync(authResult);

        // Act
        var result = await _controller.RefreshToken(refreshTokenDto);

        // Assert
        var okResult = Assert.IsType<OkObjectResult>(result.Result);
        var returnedAuthResult = Assert.IsType<AuthResultDto>(okResult.Value);
        Assert.Equal(authResult.AccessToken, returnedAuthResult.AccessToken);
        Assert.Equal(authResult.RefreshToken, returnedAuthResult.RefreshToken);
    }

    [Fact]
    public async Task RefreshToken_InvalidToken_ReturnsUnauthorized()
    {
        // Arrange
        var refreshTokenDto = new RefreshTokenDto
        {
            RefreshToken = "invalid-refresh-token"
        };

        _authServiceMock.Setup(s => s.RefreshTokenAsync(refreshTokenDto.RefreshToken))
            .ThrowsAsync(new UnauthorizedAccessException("Invalid or expired refresh token"));

        // Act
        var result = await _controller.RefreshToken(refreshTokenDto);

        // Assert
        Assert.IsType<UnauthorizedObjectResult>(result.Result);
    }

    [Fact]
    public async Task GenerateGuestLink_ValidInterviewId_ReturnsOkWithGuestLink()
    {
        // Arrange
        var interviewId = Guid.NewGuid();
        var guestLinkDto = new GuestLinkDto
        {
            GuestLink = $"/interview/guest?token=guest-token",
            ExpiresAt = DateTime.UtcNow.AddHours(24)
        };

        _authServiceMock.Setup(s => s.GenerateGuestLinkAsync(interviewId))
            .ReturnsAsync(guestLinkDto);

        // Act
        var result = await _controller.GenerateGuestLink(interviewId);

        // Assert
        var okResult = Assert.IsType<OkObjectResult>(result.Result);
        var returnedGuestLink = Assert.IsType<GuestLinkDto>(okResult.Value);
        Assert.Equal(guestLinkDto.GuestLink, returnedGuestLink.GuestLink);
        Assert.Equal(guestLinkDto.ExpiresAt, returnedGuestLink.ExpiresAt);
    }

    [Fact]
    public async Task GenerateGuestLink_InvalidInterviewId_ReturnsNotFound()
    {
        // Arrange
        var interviewId = Guid.NewGuid();

        _authServiceMock.Setup(s => s.GenerateGuestLinkAsync(interviewId))
            .ThrowsAsync(new ArgumentException("Interview not found"));

        // Act
        var result = await _controller.GenerateGuestLink(interviewId);

        // Assert
        Assert.IsType<NotFoundObjectResult>(result.Result);
    }

    [Fact]
    public async Task ValidateGuestAccess_ValidToken_ReturnsOkWithUserDto()
    {
        // Arrange
        var guestAccessDto = new GuestAccessDto
        {
            Token = "valid-guest-token"
        };

        var userDto = new UserDto
        {
            Id = Guid.Empty,
            Email = "jane@example.com",
            FirstName = "Jane",
            LastName = "Smith",
            Role = "Guest",
            IsActive = true
        };

        _authServiceMock.Setup(s => s.ValidateGuestTokenAsync(guestAccessDto.Token))
            .ReturnsAsync(userDto);

        // Act
        var result = await _controller.ValidateGuestAccess(guestAccessDto);

        // Assert
        var okResult = Assert.IsType<OkObjectResult>(result.Result);
        var returnedUser = Assert.IsType<UserDto>(okResult.Value);
        Assert.Equal(userDto.Email, returnedUser.Email);
        Assert.Equal(userDto.Role, returnedUser.Role);
    }

    [Fact]
    public async Task ValidateGuestAccess_InvalidToken_ReturnsUnauthorized()
    {
        // Arrange
        var guestAccessDto = new GuestAccessDto
        {
            Token = "invalid-guest-token"
        };

        _authServiceMock.Setup(s => s.ValidateGuestTokenAsync(guestAccessDto.Token))
            .ReturnsAsync((UserDto?)null);

        // Act
        var result = await _controller.ValidateGuestAccess(guestAccessDto);

        // Assert
        Assert.IsType<UnauthorizedObjectResult>(result.Result);
    }

    [Fact]
    public void GetCurrentUser_ValidUser_ReturnsOkWithUserDto()
    {
        // Arrange
        var userId = Guid.NewGuid();
        var claims = new List<Claim>
        {
            new(ClaimTypes.NameIdentifier, userId.ToString()),
            new(ClaimTypes.Email, "test@example.com"),
            new(ClaimTypes.Role, "HR"),
            new("firstName", "John"),
            new("lastName", "Doe"),
            new("isActive", "True")
        };

        var identity = new ClaimsIdentity(claims, "Test");
        var principal = new ClaimsPrincipal(identity);

        _controller.ControllerContext = new ControllerContext
        {
            HttpContext = new DefaultHttpContext
            {
                User = principal
            }
        };

        // Act
        var result = _controller.GetCurrentUser();

        // Assert
        var okResult = Assert.IsType<OkObjectResult>(result);
        var userDto = Assert.IsType<UserDto>(okResult.Value);
        Assert.Equal(userId, userDto.Id);
        Assert.Equal("test@example.com", userDto.Email);
        Assert.Equal("HR", userDto.Role);
        Assert.Equal("John", userDto.FirstName);
        Assert.Equal("Doe", userDto.LastName);
        Assert.True(userDto.IsActive);
    }

    [Fact]
    public void GetCurrentUser_InvalidUserContext_ReturnsBadRequest()
    {
        // Arrange
        var claims = new List<Claim>
        {
            new(ClaimTypes.Email, "test@example.com")
            // Missing NameIdentifier claim
        };

        var identity = new ClaimsIdentity(claims, "Test");
        var principal = new ClaimsPrincipal(identity);

        _controller.ControllerContext = new ControllerContext
        {
            HttpContext = new DefaultHttpContext
            {
                User = principal
            }
        };

        // Act
        var result = _controller.GetCurrentUser();

        // Assert
        Assert.IsType<BadRequestObjectResult>(result);
    }

    [Fact]
    public async Task RevokeToken_ValidToken_ReturnsOk()
    {
        // Arrange
        var refreshTokenDto = new RefreshTokenDto
        {
            RefreshToken = "token-to-revoke"
        };

        _authServiceMock.Setup(s => s.RevokeTokenAsync(refreshTokenDto.RefreshToken))
            .ReturnsAsync(true);

        // Act
        var result = await _controller.RevokeToken(refreshTokenDto);

        // Assert
        var okResult = Assert.IsType<OkObjectResult>(result);
        Assert.NotNull(okResult.Value);
    }

    [Fact]
    public async Task RevokeToken_InvalidToken_ReturnsBadRequest()
    {
        // Arrange
        var refreshTokenDto = new RefreshTokenDto
        {
            RefreshToken = "invalid-token"
        };

        _authServiceMock.Setup(s => s.RevokeTokenAsync(refreshTokenDto.RefreshToken))
            .ReturnsAsync(false);

        // Act
        var result = await _controller.RevokeToken(refreshTokenDto);

        // Assert
        Assert.IsType<BadRequestObjectResult>(result);
    }

    [Fact]
    public async Task Logout_ValidUser_ReturnsOk()
    {
        // Arrange
        var userId = Guid.NewGuid();
        var claims = new List<Claim>
        {
            new(ClaimTypes.NameIdentifier, userId.ToString())
        };

        var identity = new ClaimsIdentity(claims, "Test");
        var principal = new ClaimsPrincipal(identity);

        _controller.ControllerContext = new ControllerContext
        {
            HttpContext = new DefaultHttpContext
            {
                User = principal
            }
        };

        _authServiceMock.Setup(s => s.LogoutAsync(userId))
            .ReturnsAsync(true);

        // Act
        var result = await _controller.Logout();

        // Assert
        var okResult = Assert.IsType<OkObjectResult>(result);
        Assert.NotNull(okResult.Value);
    }
}