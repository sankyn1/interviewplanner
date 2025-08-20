using InterviewApp.Core.DTOs;
using InterviewApp.Core.Entities;
using InterviewApp.Infrastructure.Data;
using InterviewApp.Infrastructure.Services;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;
using Moq;
using Xunit;

namespace InterviewApp.Tests.Services;

public class UserManagementServiceTests
{
    private readonly Mock<UserManager<User>> _mockUserManager;
    private readonly Mock<ILogger<UserManagementService>> _mockLogger;
    private readonly ApplicationDbContext _context;
    private readonly UserManagementService _service;

    public UserManagementServiceTests()
    {
        // Setup in-memory database
        var options = new DbContextOptionsBuilder<ApplicationDbContext>()
            .UseInMemoryDatabase(databaseName: Guid.NewGuid().ToString())
            .Options;
        _context = new ApplicationDbContext(options);

        // Setup UserManager mock
        var store = new Mock<IUserStore<User>>();
        _mockUserManager = new Mock<UserManager<User>>(store.Object, null, null, null, null, null, null, null, null);
        
        // Setup Logger mock
        _mockLogger = new Mock<ILogger<UserManagementService>>();

        _service = new UserManagementService(_context, _mockUserManager.Object, _mockLogger.Object);
    }

    [Fact]
    public async Task GetUsersAsync_WithNoFilters_ReturnsAllUsers()
    {
        // Arrange
        var users = new List<User>
        {
            new User { Id = Guid.NewGuid(), Email = "user1@test.com", FirstName = "User", LastName = "One", Role = UserRole.HR, IsActive = true, CreatedAt = DateTime.UtcNow },
            new User { Id = Guid.NewGuid(), Email = "user2@test.com", FirstName = "User", LastName = "Two", Role = UserRole.Interviewer, IsActive = true, CreatedAt = DateTime.UtcNow }
        };

        _context.Users.AddRange(users);
        await _context.SaveChangesAsync();

        var query = new UserQueryDto { PageNumber = 1, PageSize = 10 };

        // Act
        var result = await _service.GetUsersAsync(query);

        // Assert
        Assert.NotNull(result);
        Assert.Equal(2, result.TotalCount);
        Assert.Equal(2, result.Users.Count);
    }

    [Fact]
    public async Task GetUsersAsync_WithRoleFilter_ReturnsFilteredUsers()
    {
        // Arrange
        var users = new List<User>
        {
            new User { Id = Guid.NewGuid(), Email = "hr@test.com", FirstName = "HR", LastName = "User", Role = UserRole.HR, IsActive = true, CreatedAt = DateTime.UtcNow },
            new User { Id = Guid.NewGuid(), Email = "interviewer@test.com", FirstName = "Interviewer", LastName = "User", Role = UserRole.Interviewer, IsActive = true, CreatedAt = DateTime.UtcNow }
        };

        _context.Users.AddRange(users);
        await _context.SaveChangesAsync();

        var query = new UserQueryDto { Role = UserRole.HR, PageNumber = 1, PageSize = 10 };

        // Act
        var result = await _service.GetUsersAsync(query);

        // Assert
        Assert.NotNull(result);
        Assert.Equal(1, result.TotalCount);
        Assert.Equal(1, result.Users.Count);
        Assert.Equal(UserRole.HR, result.Users.First().Role);
    }

    [Fact]
    public async Task GetUsersAsync_WithSearchFilter_ReturnsMatchingUsers()
    {
        // Arrange
        var users = new List<User>
        {
            new User { Id = Guid.NewGuid(), Email = "john.doe@test.com", FirstName = "John", LastName = "Doe", Role = UserRole.HR, IsActive = true, CreatedAt = DateTime.UtcNow },
            new User { Id = Guid.NewGuid(), Email = "jane.smith@test.com", FirstName = "Jane", LastName = "Smith", Role = UserRole.Interviewer, IsActive = true, CreatedAt = DateTime.UtcNow }
        };

        _context.Users.AddRange(users);
        await _context.SaveChangesAsync();

        var query = new UserQueryDto { Search = "john", PageNumber = 1, PageSize = 10 };

        // Act
        var result = await _service.GetUsersAsync(query);

        // Assert
        Assert.NotNull(result);
        Assert.Equal(1, result.TotalCount);
        Assert.Equal(1, result.Users.Count);
        Assert.Contains("John", result.Users.First().FirstName);
    }

    [Fact]
    public async Task GetUserByIdAsync_WithValidId_ReturnsUser()
    {
        // Arrange
        var userId = Guid.NewGuid();
        var user = new User 
        { 
            Id = userId, 
            Email = "test@test.com", 
            FirstName = "Test", 
            LastName = "User", 
            Role = UserRole.HR, 
            IsActive = true, 
            CreatedAt = DateTime.UtcNow,
            EmailConfirmed = true
        };

        _context.Users.Add(user);
        await _context.SaveChangesAsync();

        // Act
        var result = await _service.GetUserByIdAsync(userId);

        // Assert
        Assert.NotNull(result);
        Assert.Equal(userId, result.Id);
        Assert.Equal("test@test.com", result.Email);
        Assert.Equal("Test", result.FirstName);
        Assert.Equal("User", result.LastName);
        Assert.Equal(UserRole.HR, result.Role);
        Assert.True(result.IsActive);
        Assert.True(result.EmailConfirmed);
    }

    [Fact]
    public async Task GetUserByIdAsync_WithInvalidId_ReturnsNull()
    {
        // Arrange
        var invalidId = Guid.NewGuid();

        // Act
        var result = await _service.GetUserByIdAsync(invalidId);

        // Assert
        Assert.Null(result);
    }

    [Fact]
    public async Task CreateUserAsync_WithValidData_ReturnsCreatedUser()
    {
        // Arrange
        var createUserDto = new CreateUserDto
        {
            Email = "newuser@test.com",
            Password = "TestPassword123!",
            FirstName = "New",
            LastName = "User",
            Role = UserRole.HR
        };

        _mockUserManager.Setup(x => x.CreateAsync(It.IsAny<User>(), It.IsAny<string>()))
            .ReturnsAsync(IdentityResult.Success);

        // Act
        var result = await _service.CreateUserAsync(createUserDto);

        // Assert
        Assert.NotNull(result);
        Assert.Equal(createUserDto.Email, result.Email);
        Assert.Equal(createUserDto.FirstName, result.FirstName);
        Assert.Equal(createUserDto.LastName, result.LastName);
        Assert.Equal(createUserDto.Role, result.Role);
        Assert.True(result.IsActive);
        Assert.True(result.EmailConfirmed);
    }

    [Fact]
    public async Task CreateUserAsync_WithDuplicateEmail_ThrowsException()
    {
        // Arrange
        var existingUser = new User 
        { 
            Id = Guid.NewGuid(), 
            Email = "existing@test.com", 
            FirstName = "Existing", 
            LastName = "User", 
            Role = UserRole.HR, 
            IsActive = true, 
            CreatedAt = DateTime.UtcNow 
        };

        _context.Users.Add(existingUser);
        await _context.SaveChangesAsync();

        var createUserDto = new CreateUserDto
        {
            Email = "existing@test.com",
            Password = "TestPassword123!",
            FirstName = "New",
            LastName = "User",
            Role = UserRole.HR
        };

        // Act & Assert
        await Assert.ThrowsAsync<InvalidOperationException>(() => _service.CreateUserAsync(createUserDto));
    }

    [Fact]
    public async Task UserExistsByEmailAsync_WithExistingEmail_ReturnsTrue()
    {
        // Arrange
        var user = new User 
        { 
            Id = Guid.NewGuid(), 
            Email = "existing@test.com", 
            FirstName = "Existing", 
            LastName = "User", 
            Role = UserRole.HR, 
            IsActive = true, 
            CreatedAt = DateTime.UtcNow 
        };

        _context.Users.Add(user);
        await _context.SaveChangesAsync();

        // Act
        var result = await _service.UserExistsByEmailAsync("existing@test.com");

        // Assert
        Assert.True(result);
    }

    [Fact]
    public async Task UserExistsByEmailAsync_WithNonExistingEmail_ReturnsFalse()
    {
        // Act
        var result = await _service.UserExistsByEmailAsync("nonexisting@test.com");

        // Assert
        Assert.False(result);
    }

    [Fact]
    public async Task GetUsersByRoleAsync_WithValidRole_ReturnsUsersWithRole()
    {
        // Arrange
        var users = new List<User>
        {
            new User { Id = Guid.NewGuid(), Email = "hr1@test.com", FirstName = "HR", LastName = "One", Role = UserRole.HR, IsActive = true, CreatedAt = DateTime.UtcNow },
            new User { Id = Guid.NewGuid(), Email = "hr2@test.com", FirstName = "HR", LastName = "Two", Role = UserRole.HR, IsActive = true, CreatedAt = DateTime.UtcNow },
            new User { Id = Guid.NewGuid(), Email = "interviewer@test.com", FirstName = "Interviewer", LastName = "User", Role = UserRole.Interviewer, IsActive = true, CreatedAt = DateTime.UtcNow }
        };

        _context.Users.AddRange(users);
        await _context.SaveChangesAsync();

        // Act
        var result = await _service.GetUsersByRoleAsync(UserRole.HR);

        // Assert
        Assert.NotNull(result);
        Assert.Equal(2, result.Count);
        Assert.All(result, user => Assert.Equal(UserRole.HR, user.Role));
    }

    [Fact]
    public async Task CanAssignRoleAsync_SuperAdminAssigningSuperAdmin_ReturnsTrue()
    {
        // Arrange
        var superAdminId = Guid.NewGuid();
        var superAdmin = new User 
        { 
            Id = superAdminId, 
            Email = "superadmin@test.com", 
            FirstName = "Super", 
            LastName = "Admin", 
            Role = UserRole.SuperAdmin, 
            IsActive = true, 
            CreatedAt = DateTime.UtcNow 
        };

        _context.Users.Add(superAdmin);
        await _context.SaveChangesAsync();

        // Act
        var result = await _service.CanAssignRoleAsync(superAdminId, UserRole.SuperAdmin);

        // Assert
        Assert.True(result);
    }

    [Fact]
    public async Task CanAssignRoleAsync_HRAssigningSuperAdmin_ReturnsFalse()
    {
        // Arrange
        var hrId = Guid.NewGuid();
        var hrUser = new User 
        { 
            Id = hrId, 
            Email = "hr@test.com", 
            FirstName = "HR", 
            LastName = "User", 
            Role = UserRole.HR, 
            IsActive = true, 
            CreatedAt = DateTime.UtcNow 
        };

        _context.Users.Add(hrUser);
        await _context.SaveChangesAsync();

        // Act
        var result = await _service.CanAssignRoleAsync(hrId, UserRole.SuperAdmin);

        // Assert
        Assert.False(result);
    }

    [Fact]
    public async Task CanAssignRoleAsync_SuperAdminAssigningHR_ReturnsTrue()
    {
        // Arrange
        var superAdminId = Guid.NewGuid();
        var superAdmin = new User 
        { 
            Id = superAdminId, 
            Email = "superadmin@test.com", 
            FirstName = "Super", 
            LastName = "Admin", 
            Role = UserRole.SuperAdmin, 
            IsActive = true, 
            CreatedAt = DateTime.UtcNow 
        };

        _context.Users.Add(superAdmin);
        await _context.SaveChangesAsync();

        // Act
        var result = await _service.CanAssignRoleAsync(superAdminId, UserRole.HR);

        // Assert
        Assert.True(result);
    }

    public void Dispose()
    {
        _context.Dispose();
    }
}