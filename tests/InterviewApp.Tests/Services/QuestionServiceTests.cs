using InterviewApp.Core.DTOs;
using InterviewApp.Core.Entities;
using InterviewApp.Infrastructure.Data;
using InterviewApp.Infrastructure.Services;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;
using Moq;
using Xunit;

namespace InterviewApp.Tests.Services;

public class QuestionServiceTests : IDisposable
{
    private readonly ApplicationDbContext _context;
    private readonly Mock<ILogger<QuestionService>> _mockLogger;
    private readonly QuestionService _service;

    public QuestionServiceTests()
    {
        // Setup in-memory database
        var options = new DbContextOptionsBuilder<ApplicationDbContext>()
            .UseInMemoryDatabase(databaseName: Guid.NewGuid().ToString())
            .Options;
        _context = new ApplicationDbContext(options);

        // Setup Logger mock
        _mockLogger = new Mock<ILogger<QuestionService>>();

        _service = new QuestionService(_context, _mockLogger.Object);

        // Seed test data
        SeedTestData();
    }

    private void SeedTestData()
    {
        var users = new List<User>
        {
            new User 
            { 
                Id = Guid.Parse("11111111-1111-1111-1111-111111111111"), 
                Email = "admin@test.com", 
                FirstName = "Admin", 
                LastName = "User", 
                Role = UserRole.SuperAdmin 
            },
            new User 
            { 
                Id = Guid.Parse("22222222-2222-2222-2222-222222222222"), 
                Email = "hr@test.com", 
                FirstName = "HR", 
                LastName = "User", 
                Role = UserRole.HR 
            }
        };

        var questions = new List<Question>
        {
            new Question
            {
                Id = Guid.Parse("33333333-3333-3333-3333-333333333333"),
                Technology = "C#",
                Difficulty = DifficultyLevel.Easy,
                QuestionText = "What is a class in C#?",
                Answer = "A class is a blueprint for creating objects.",
                Type = QuestionType.Technical,
                Source = QuestionSource.Database,
                CreatedBy = users[0].Id,
                CreatedAt = DateTime.UtcNow.AddDays(-5)
            },
            new Question
            {
                Id = Guid.Parse("44444444-4444-4444-4444-444444444444"),
                Technology = "C#",
                Difficulty = DifficultyLevel.Medium,
                QuestionText = "Explain LINQ in C#",
                Answer = "LINQ is Language Integrated Query for querying data.",
                Type = QuestionType.Technical,
                Source = QuestionSource.Database,
                CreatedBy = users[1].Id,
                CreatedAt = DateTime.UtcNow.AddDays(-3)
            },
            new Question
            {
                Id = Guid.Parse("55555555-5555-5555-5555-555555555555"),
                Technology = "JavaScript",
                Difficulty = DifficultyLevel.Easy,
                QuestionText = "What is a closure in JavaScript?",
                Answer = "A closure is a function that has access to outer scope variables.",
                Type = QuestionType.Technical,
                Source = QuestionSource.Database,
                CreatedBy = users[0].Id,
                CreatedAt = DateTime.UtcNow.AddDays(-2)
            },
            new Question
            {
                Id = Guid.Parse("66666666-6666-6666-6666-666666666666"),
                Technology = "JavaScript",
                Difficulty = DifficultyLevel.Hard,
                QuestionText = "Implement a debounce function",
                Answer = "A debounce function delays execution until after a specified time.",
                Type = QuestionType.Coding,
                Source = QuestionSource.Database,
                CreatedBy = users[1].Id,
                CreatedAt = DateTime.UtcNow.AddDays(-1)
            }
        };

        _context.Users.AddRange(users);
        _context.Questions.AddRange(questions);
        _context.SaveChanges();
    }

    [Fact]
    public async Task GetQuestionsAsync_WithNoFilters_ReturnsAllQuestions()
    {
        // Arrange
        var query = new QuestionQueryDto { PageNumber = 1, PageSize = 10 };

        // Act
        var result = await _service.GetQuestionsAsync(query);

        // Assert
        Assert.NotNull(result);
        Assert.Equal(4, result.TotalCount);
        Assert.Equal(4, result.Questions.Count);
        Assert.Equal(1, result.PageNumber);
        Assert.Equal(10, result.PageSize);
    }

    [Fact]
    public async Task GetQuestionsAsync_WithTechnologyFilter_ReturnsFilteredQuestions()
    {
        // Arrange
        var query = new QuestionQueryDto { Technology = "C#", PageNumber = 1, PageSize = 10 };

        // Act
        var result = await _service.GetQuestionsAsync(query);

        // Assert
        Assert.NotNull(result);
        Assert.Equal(2, result.TotalCount);
        Assert.Equal(2, result.Questions.Count);
        Assert.All(result.Questions, q => Assert.Equal("C#", q.Technology));
    }

    [Fact]
    public async Task GetQuestionsAsync_WithDifficultyFilter_ReturnsFilteredQuestions()
    {
        // Arrange
        var query = new QuestionQueryDto { Difficulty = DifficultyLevel.Easy, PageNumber = 1, PageSize = 10 };

        // Act
        var result = await _service.GetQuestionsAsync(query);

        // Assert
        Assert.NotNull(result);
        Assert.Equal(2, result.TotalCount);
        Assert.Equal(2, result.Questions.Count);
        Assert.All(result.Questions, q => Assert.Equal(DifficultyLevel.Easy, q.Difficulty));
    }

    [Fact]
    public async Task GetQuestionsAsync_WithSearchFilter_ReturnsMatchingQuestions()
    {
        // Arrange
        var query = new QuestionQueryDto { Search = "class", PageNumber = 1, PageSize = 10 };

        // Act
        var result = await _service.GetQuestionsAsync(query);

        // Assert
        Assert.NotNull(result);
        Assert.Equal(1, result.TotalCount);
        Assert.Equal(1, result.Questions.Count);
        Assert.Contains("class", result.Questions[0].QuestionText, StringComparison.OrdinalIgnoreCase);
    }

    [Fact]
    public async Task GetQuestionsAsync_WithPagination_ReturnsCorrectPage()
    {
        // Arrange
        var query = new QuestionQueryDto { PageNumber = 2, PageSize = 2 };

        // Act
        var result = await _service.GetQuestionsAsync(query);

        // Assert
        Assert.NotNull(result);
        Assert.Equal(4, result.TotalCount);
        Assert.Equal(2, result.Questions.Count);
        Assert.Equal(2, result.PageNumber);
        Assert.Equal(2, result.PageSize);
        Assert.Equal(2, result.TotalPages);
    }

    [Fact]
    public async Task GetQuestionByIdAsync_WithValidId_ReturnsQuestion()
    {
        // Arrange
        var questionId = Guid.Parse("33333333-3333-3333-3333-333333333333");

        // Act
        var result = await _service.GetQuestionByIdAsync(questionId);

        // Assert
        Assert.NotNull(result);
        Assert.Equal(questionId, result.Id);
        Assert.Equal("C#", result.Technology);
        Assert.Equal("What is a class in C#?", result.QuestionText);
        Assert.Equal("A class is a blueprint for creating objects.", result.Answer);
    }

    [Fact]
    public async Task GetQuestionByIdAsync_WithInvalidId_ReturnsNull()
    {
        // Arrange
        var questionId = Guid.NewGuid();

        // Act
        var result = await _service.GetQuestionByIdAsync(questionId);

        // Assert
        Assert.Null(result);
    }

    [Fact]
    public async Task CreateQuestionAsync_WithValidData_CreatesQuestion()
    {
        // Arrange
        var createDto = new CreateQuestionDto
        {
            Technology = "Python",
            Difficulty = DifficultyLevel.Medium,
            QuestionText = "What is a decorator in Python?",
            Answer = "A decorator is a function that modifies another function.",
            Type = QuestionType.Technical,
            Metadata = "{\"tags\": [\"python\", \"decorators\"]}"
        };
        var createdBy = Guid.Parse("11111111-1111-1111-1111-111111111111");

        // Act
        var result = await _service.CreateQuestionAsync(createDto, createdBy);

        // Assert
        Assert.NotNull(result);
        Assert.Equal("Python", result.Technology);
        Assert.Equal(DifficultyLevel.Medium, result.Difficulty);
        Assert.Equal("What is a decorator in Python?", result.QuestionText);
        Assert.Equal("A decorator is a function that modifies another function.", result.Answer);
        Assert.Equal(QuestionType.Technical, result.Type);
        Assert.Equal(QuestionSource.Database, result.Source);
        Assert.Equal(createdBy, result.CreatedBy);

        // Verify it was saved to database
        var savedQuestion = await _context.Questions.FindAsync(result.Id);
        Assert.NotNull(savedQuestion);
    }

    [Fact]
    public async Task UpdateQuestionAsync_WithValidData_UpdatesQuestion()
    {
        // Arrange
        var questionId = Guid.Parse("33333333-3333-3333-3333-333333333333");
        var updateDto = new UpdateQuestionDto
        {
            Technology = "C#",
            Difficulty = DifficultyLevel.Medium,
            QuestionText = "What is an abstract class in C#?",
            Answer = "An abstract class is a class that cannot be instantiated.",
            Type = QuestionType.Technical,
            Metadata = "{\"updated\": true}"
        };

        // Act
        var result = await _service.UpdateQuestionAsync(questionId, updateDto);

        // Assert
        Assert.NotNull(result);
        Assert.Equal(questionId, result.Id);
        Assert.Equal(DifficultyLevel.Medium, result.Difficulty);
        Assert.Equal("What is an abstract class in C#?", result.QuestionText);
        Assert.Equal("An abstract class is a class that cannot be instantiated.", result.Answer);
    }

    [Fact]
    public async Task UpdateQuestionAsync_WithInvalidId_ThrowsArgumentException()
    {
        // Arrange
        var questionId = Guid.NewGuid();
        var updateDto = new UpdateQuestionDto
        {
            Technology = "C#",
            Difficulty = DifficultyLevel.Medium,
            QuestionText = "Updated question",
            Answer = "Updated answer",
            Type = QuestionType.Technical
        };

        // Act & Assert
        await Assert.ThrowsAsync<ArgumentException>(() => _service.UpdateQuestionAsync(questionId, updateDto));
    }

    [Fact]
    public async Task DeleteQuestionAsync_WithValidId_DeletesQuestion()
    {
        // Arrange
        var questionId = Guid.Parse("33333333-3333-3333-3333-333333333333");

        // Act
        var result = await _service.DeleteQuestionAsync(questionId);

        // Assert
        Assert.True(result);

        // Verify it was deleted from database
        var deletedQuestion = await _context.Questions.FindAsync(questionId);
        Assert.Null(deletedQuestion);
    }

    [Fact]
    public async Task DeleteQuestionAsync_WithInvalidId_ReturnsFalse()
    {
        // Arrange
        var questionId = Guid.NewGuid();

        // Act
        var result = await _service.DeleteQuestionAsync(questionId);

        // Assert
        Assert.False(result);
    }

    [Fact]
    public async Task GetQuestionsByTechnologyAsync_WithValidTechnology_ReturnsQuestions()
    {
        // Act
        var result = await _service.GetQuestionsByTechnologyAsync("C#");

        // Assert
        Assert.NotNull(result);
        Assert.Equal(2, result.Count);
        Assert.All(result, q => Assert.Equal("C#", q.Technology));
    }

    [Fact]
    public async Task GetQuestionsByTechnologyAsync_WithDifficultyFilter_ReturnsFilteredQuestions()
    {
        // Act
        var result = await _service.GetQuestionsByTechnologyAsync("C#", DifficultyLevel.Easy);

        // Assert
        Assert.NotNull(result);
        Assert.Single(result);
        Assert.Equal("C#", result[0].Technology);
        Assert.Equal(DifficultyLevel.Easy, result[0].Difficulty);
    }

    [Fact]
    public async Task GetQuestionsByTechnologiesAsync_WithValidTechnologies_ReturnsQuestions()
    {
        // Arrange
        var technologies = new List<string> { "C#", "JavaScript" };

        // Act
        var result = await _service.GetQuestionsByTechnologiesAsync(technologies);

        // Assert
        Assert.NotNull(result);
        Assert.Equal(4, result.Count);
        Assert.All(result, q => Assert.Contains(q.Technology, technologies));
    }

    [Fact]
    public async Task GetTechnologiesAsync_ReturnsAllTechnologies()
    {
        // Act
        var result = await _service.GetTechnologiesAsync();

        // Assert
        Assert.NotNull(result);
        Assert.Equal(2, result.Count);
        
        var csharpTech = result.FirstOrDefault(t => t.Technology == "C#");
        Assert.NotNull(csharpTech);
        Assert.Equal(2, csharpTech.QuestionCount);

        var jsTech = result.FirstOrDefault(t => t.Technology == "JavaScript");
        Assert.NotNull(jsTech);
        Assert.Equal(2, jsTech.QuestionCount);
    }

    [Fact]
    public async Task SearchQuestionsAsync_WithValidSearchText_ReturnsMatchingQuestions()
    {
        // Act
        var result = await _service.SearchQuestionsAsync("closure");

        // Assert
        Assert.NotNull(result);
        Assert.Single(result);
        Assert.Contains("closure", result[0].QuestionText, StringComparison.OrdinalIgnoreCase);
    }

    [Fact]
    public async Task GetRandomQuestionsAsync_WithValidParameters_ReturnsRandomQuestions()
    {
        // Arrange
        var technologies = new List<string> { "C#", "JavaScript" };

        // Act
        var result = await _service.GetRandomQuestionsAsync(technologies, DifficultyLevel.Easy, 2);

        // Assert
        Assert.NotNull(result);
        Assert.Equal(2, result.Count);
        Assert.All(result, q => Assert.Equal(DifficultyLevel.Easy, q.Difficulty));
        Assert.All(result, q => Assert.Contains(q.Technology, technologies));
    }

    [Fact]
    public async Task QuestionExistsAsync_WithExistingQuestion_ReturnsTrue()
    {
        // Act
        var result = await _service.QuestionExistsAsync("What is a class in C#?", "C#");

        // Assert
        Assert.True(result);
    }

    [Fact]
    public async Task QuestionExistsAsync_WithNonExistingQuestion_ReturnsFalse()
    {
        // Act
        var result = await _service.QuestionExistsAsync("Non-existing question", "C#");

        // Assert
        Assert.False(result);
    }

    [Fact]
    public async Task GetQuestionsCountAsync_WithNoFilters_ReturnsAllCount()
    {
        // Act
        var result = await _service.GetQuestionsCountAsync();

        // Assert
        Assert.Equal(4, result);
    }

    [Fact]
    public async Task GetQuestionsCountAsync_WithTechnologyFilter_ReturnsFilteredCount()
    {
        // Act
        var result = await _service.GetQuestionsCountAsync("C#");

        // Assert
        Assert.Equal(2, result);
    }

    [Fact]
    public async Task GetQuestionsCountAsync_WithDifficultyFilter_ReturnsFilteredCount()
    {
        // Act
        var result = await _service.GetQuestionsCountAsync(difficulty: DifficultyLevel.Easy);

        // Assert
        Assert.Equal(2, result);
    }

    [Fact]
    public async Task GetQuestionsCountAsync_WithTypeFilter_ReturnsFilteredCount()
    {
        // Act
        var result = await _service.GetQuestionsCountAsync(type: QuestionType.Coding);

        // Assert
        Assert.Equal(1, result);
    }

    public void Dispose()
    {
        _context.Dispose();
    }
}