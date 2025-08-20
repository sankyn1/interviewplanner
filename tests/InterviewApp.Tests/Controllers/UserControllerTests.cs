using InterviewApp.Core.DTOs;
using InterviewApp.Core.Entities;
using InterviewApp.Infrastructure.Data;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using System.Net;
using System.Net.Http.Headers;
using System.Text;
using System.Text.Json;
using Xunit;

namespace InterviewApp.Tests.Controllers;

public class UserControllerTests : IClassFixture<WebApplicationFactory<Program>>
{
    private readonly WebApplicationFactory<Program> _factory;
    private readonly HttpClient _client;
    private readonly JsonSerializerOptions _jsonOptions;

    public UserControllerTests(WebApplicationFactory<Program> factory)
    {
        _factory = factory.WithWebHostBuilder(builder =>
        {
            builder.UseEnvironment("Testing");
            builder.ConfigureServices(services =>
            {
                // Remove the existing DbContext registration
                var descriptor = services.SingleOrDefault(d => d.ServiceType == typeof(DbContextOptions<ApplicationDbContext>));
                if (descriptor != null)
                {
                    services.Remove(descriptor);
                }

                // Add in-memory database for testing
                services.AddDbContext<ApplicationDbContext>(options =>
                {
                    options.UseInMemoryDatabase("TestDb_UserController");
                });
            });
        });

        _client = _factory.CreateClient();
        _jsonOptions = new JsonSerializerOptions
        {
            PropertyNamingPolicy = JsonNamingPolicy.CamelCase
        };
    }

    [Fact]
    public async Task GetUsers_WithoutAuthentication_ReturnsUnauthorized()
    {
        // Act
        var response = await _client.GetAsync("/api/user");

        // Assert
        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
    }

    [Fact]
    public async Task GetUsers_WithSuperAdminRole_ReturnsUsers()
    {
        // Arrange
        var token = await GetSuperAdminTokenAsync();
        _client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", token);

        // Act
        var response = await _client.GetAsync("/api/user");

        // Assert
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var content = await response.Content.ReadAsStringAsync();
        var result = JsonSerializer.Deserialize<UsersPagedResultDto>(content, _jsonOptions);
        Assert.NotNull(result);
        Assert.True(result.Users.Count >= 0);
    }

    [Fact]
    public async Task GetUsers_WithHRRole_ReturnsForbidden()
    {
        // Arrange
        var token = await GetHRTokenAsync();
        _client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", token);

        // Act
        var response = await _client.GetAsync("/api/user");

        // Assert
        Assert.Equal(HttpStatusCode.Forbidden, response.StatusCode);
    }

    [Fact]
    public async Task CreateUser_WithValidData_ReturnsCreatedUser()
    {
        // Arrange
        var token = await GetSuperAdminTokenAsync();
        _client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", token);

        var createUserDto = new CreateUserDto
        {
            Email = "newuser@test.com",
            Password = "TestPassword123!",
            FirstName = "New",
            LastName = "User",
            Role = UserRole.HR
        };

        var json = JsonSerializer.Serialize(createUserDto, _jsonOptions);
        var content = new StringContent(json, Encoding.UTF8, "application/json");

        // Act
        var response = await _client.PostAsync("/api/user", content);

        // Assert
        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        var responseContent = await response.Content.ReadAsStringAsync();
        var result = JsonSerializer.Deserialize<UserDetailsDto>(responseContent, _jsonOptions);
        Assert.NotNull(result);
        Assert.Equal(createUserDto.Email, result.Email);
        Assert.Equal(createUserDto.FirstName, result.FirstName);
        Assert.Equal(createUserDto.LastName, result.LastName);
        Assert.Equal(createUserDto.Role, result.Role);
    }

    [Fact]
    public async Task CreateUser_WithDuplicateEmail_ReturnsBadRequest()
    {
        // Arrange
        var token = await GetSuperAdminTokenAsync();
        _client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", token);

        var createUserDto = new CreateUserDto
        {
            Email = "duplicate@test.com",
            Password = "TestPassword123!",
            FirstName = "First",
            LastName = "User",
            Role = UserRole.HR
        };

        var json = JsonSerializer.Serialize(createUserDto, _jsonOptions);
        var content1 = new StringContent(json, Encoding.UTF8, "application/json");
        var content2 = new StringContent(json, Encoding.UTF8, "application/json");

        // Act
        var response1 = await _client.PostAsync("/api/user", content1);
        var response2 = await _client.PostAsync("/api/user", content2);

        // Assert
        Assert.Equal(HttpStatusCode.Created, response1.StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, response2.StatusCode);
    }

    [Fact]
    public async Task UpdateUser_WithValidData_ReturnsUpdatedUser()
    {
        // Arrange
        var token = await GetSuperAdminTokenAsync();
        _client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", token);

        // First create a user
        var createUserDto = new CreateUserDto
        {
            Email = "updatetest@test.com",
            Password = "TestPassword123!",
            FirstName = "Update",
            LastName = "Test",
            Role = UserRole.HR
        };

        var createJson = JsonSerializer.Serialize(createUserDto, _jsonOptions);
        var createContent = new StringContent(createJson, Encoding.UTF8, "application/json");
        var createResponse = await _client.PostAsync("/api/user", createContent);
        var createdUser = JsonSerializer.Deserialize<UserDetailsDto>(await createResponse.Content.ReadAsStringAsync(), _jsonOptions);

        // Now update the user
        var updateUserDto = new UpdateUserDto
        {
            Email = "updated@test.com",
            FirstName = "Updated",
            LastName = "User",
            Role = UserRole.Interviewer
        };

        var updateJson = JsonSerializer.Serialize(updateUserDto, _jsonOptions);
        var updateContent = new StringContent(updateJson, Encoding.UTF8, "application/json");

        // Act
        var response = await _client.PutAsync($"/api/user/{createdUser!.Id}", updateContent);

        // Assert
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var responseContent = await response.Content.ReadAsStringAsync();
        var result = JsonSerializer.Deserialize<UserDetailsDto>(responseContent, _jsonOptions);
        Assert.NotNull(result);
        Assert.Equal(updateUserDto.Email, result.Email);
        Assert.Equal(updateUserDto.FirstName, result.FirstName);
        Assert.Equal(updateUserDto.LastName, result.LastName);
        Assert.Equal(updateUserDto.Role, result.Role);
    }

    [Fact]
    public async Task SetUserActivation_WithValidData_ReturnsSuccess()
    {
        // Arrange
        var token = await GetSuperAdminTokenAsync();
        _client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", token);

        // First create a user
        var createUserDto = new CreateUserDto
        {
            Email = "activationtest@test.com",
            Password = "TestPassword123!",
            FirstName = "Activation",
            LastName = "Test",
            Role = UserRole.HR
        };

        var createJson = JsonSerializer.Serialize(createUserDto, _jsonOptions);
        var createContent = new StringContent(createJson, Encoding.UTF8, "application/json");
        var createResponse = await _client.PostAsync("/api/user", createContent);
        var createdUser = JsonSerializer.Deserialize<UserDetailsDto>(await createResponse.Content.ReadAsStringAsync(), _jsonOptions);

        // Now deactivate the user
        var activationDto = new UserActivationDto { IsActive = false };
        var activationJson = JsonSerializer.Serialize(activationDto, _jsonOptions);
        var activationContent = new StringContent(activationJson, Encoding.UTF8, "application/json");

        // Act
        var response = await _client.PutAsync($"/api/user/{createdUser!.Id}/activation", activationContent);

        // Assert
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
    }

    [Fact]
    public async Task DeleteUser_WithValidId_ReturnsSuccess()
    {
        // Arrange
        var token = await GetSuperAdminTokenAsync();
        _client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", token);

        // First create a user
        var createUserDto = new CreateUserDto
        {
            Email = "deletetest@test.com",
            Password = "TestPassword123!",
            FirstName = "Delete",
            LastName = "Test",
            Role = UserRole.HR
        };

        var createJson = JsonSerializer.Serialize(createUserDto, _jsonOptions);
        var createContent = new StringContent(createJson, Encoding.UTF8, "application/json");
        var createResponse = await _client.PostAsync("/api/user", createContent);
        var createdUser = JsonSerializer.Deserialize<UserDetailsDto>(await createResponse.Content.ReadAsStringAsync(), _jsonOptions);

        // Act
        var response = await _client.DeleteAsync($"/api/user/{createdUser!.Id}");

        // Assert
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
    }

    [Fact]
    public async Task GetUsersByRole_WithValidRole_ReturnsUsers()
    {
        // Arrange
        var token = await GetSuperAdminTokenAsync();
        _client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", token);

        // Act
        var response = await _client.GetAsync($"/api/user/by-role/{UserRole.HR}");

        // Assert
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var content = await response.Content.ReadAsStringAsync();
        var result = JsonSerializer.Deserialize<List<UserListDto>>(content, _jsonOptions);
        Assert.NotNull(result);
    }

    [Fact]
    public async Task GetProfile_WithAuthentication_ReturnsUserProfile()
    {
        // Arrange
        var token = await GetSuperAdminTokenAsync();
        _client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", token);

        // Act
        var response = await _client.GetAsync("/api/user/profile");

        // Assert
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var content = await response.Content.ReadAsStringAsync();
        var result = JsonSerializer.Deserialize<UserDetailsDto>(content, _jsonOptions);
        Assert.NotNull(result);
    }

    [Fact]
    public async Task ChangePassword_WithValidData_ReturnsSuccess()
    {
        // Arrange
        var token = await GetSuperAdminTokenAsync();
        _client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", token);

        // First create a user
        var createUserDto = new CreateUserDto
        {
            Email = "passwordtest@test.com",
            Password = "TestPassword123!",
            FirstName = "Password",
            LastName = "Test",
            Role = UserRole.HR
        };

        var createJson = JsonSerializer.Serialize(createUserDto, _jsonOptions);
        var createContent = new StringContent(createJson, Encoding.UTF8, "application/json");
        var createResponse = await _client.PostAsync("/api/user", createContent);
        var createdUser = JsonSerializer.Deserialize<UserDetailsDto>(await createResponse.Content.ReadAsStringAsync(), _jsonOptions);

        // Now change password
        var changePasswordDto = new ChangePasswordDto { NewPassword = "NewPassword123!" };
        var passwordJson = JsonSerializer.Serialize(changePasswordDto, _jsonOptions);
        var passwordContent = new StringContent(passwordJson, Encoding.UTF8, "application/json");

        // Act
        var response = await _client.PutAsync($"/api/user/{createdUser!.Id}/password", passwordContent);

        // Assert
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
    }

    private async Task<string> GetSuperAdminTokenAsync()
    {
        // This would typically involve creating a test user and getting a token
        // For now, we'll use a mock token or create a test user
        using var scope = _factory.Services.CreateScope();
        var context = scope.ServiceProvider.GetRequiredService<ApplicationDbContext>();
        
        // Ensure database is created
        await context.Database.EnsureCreatedAsync();
        
        // Create a test super admin user if it doesn't exist
        var testUser = await context.Users.FirstOrDefaultAsync(u => u.Email == "superadmin@test.com");
        if (testUser == null)
        {
            testUser = new User
            {
                Id = Guid.NewGuid(),
                Email = "superadmin@test.com",
                UserName = "superadmin@test.com",
                FirstName = "Super",
                LastName = "Admin",
                Role = UserRole.SuperAdmin,
                IsActive = true,
                EmailConfirmed = true,
                CreatedAt = DateTime.UtcNow,
                UpdatedAt = DateTime.UtcNow
            };
            context.Users.Add(testUser);
            await context.SaveChangesAsync();
        }

        // For testing purposes, we'll create a simple JWT token
        // In a real scenario, you'd use the actual auth service
        var jwtService = scope.ServiceProvider.GetRequiredService<InterviewApp.Core.Interfaces.IJwtService>();
        return jwtService.GenerateAccessToken(testUser);
    }

    private async Task<string> GetHRTokenAsync()
    {
        using var scope = _factory.Services.CreateScope();
        var context = scope.ServiceProvider.GetRequiredService<ApplicationDbContext>();
        
        // Ensure database is created
        await context.Database.EnsureCreatedAsync();
        
        // Create a test HR user if it doesn't exist
        var testUser = await context.Users.FirstOrDefaultAsync(u => u.Email == "hr@test.com");
        if (testUser == null)
        {
            testUser = new User
            {
                Id = Guid.NewGuid(),
                Email = "hr@test.com",
                UserName = "hr@test.com",
                FirstName = "HR",
                LastName = "User",
                Role = UserRole.HR,
                IsActive = true,
                EmailConfirmed = true,
                CreatedAt = DateTime.UtcNow,
                UpdatedAt = DateTime.UtcNow
            };
            context.Users.Add(testUser);
            await context.SaveChangesAsync();
        }

        var jwtService = scope.ServiceProvider.GetRequiredService<InterviewApp.Core.Interfaces.IJwtService>();
        return jwtService.GenerateAccessToken(testUser);
    }
}