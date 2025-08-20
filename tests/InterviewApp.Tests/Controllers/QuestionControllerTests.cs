using InterviewApp.API.Controllers;
using InterviewApp.Core.DTOs;
using InterviewApp.Core.Entities;
using InterviewApp.Core.Interfaces;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.Logging;
using Moq;
using System.Security.Claims;
using Xunit;

namespace InterviewApp.Tests.Controllers;

public class QuestionControllerTests
{
    private readonly Mock<IQuestionService> _mockQuestionService;
    private readonly Mock<ILogger<QuestionController>> _mockLogger;
    private readonly QuestionController _controller;
    private readonly Guid _testUserId = Guid.NewGuid();

    public QuestionControllerTests()
    {
        _mockQuestionService = new Mock<IQuestionService>();
        _mockLogger = new Mock<ILogger<QuestionController>>();
        _controller = new QuestionController(_mockQuestionService.Object, _mockLogger.Object);

        // Setup user context
        var claims = new List<Claim>
        {
            new Claim(ClaimTypes.NameIdentifier, _testUserId.ToString()),
            new Claim(ClaimTypes.Role, "SuperAdmin")
        };
        var identity = new ClaimsIdentity(claims, "TestAuth");
        var principal = new ClaimsPrincipal(identity);

        _controller.ControllerContext = new ControllerContext
        {
            HttpContext = new DefaultHttpContext { User = principal }
        };
    }

    [Fact]
    public async Task GetQuestions_WithValidQuery_ReturnsOkResult()
    {
        // Arrange
        var query = new QuestionQueryDto { PageNumber = 1, PageSize = 10 };
        var expectedResult = new QuestionsPagedResultDto
        {
            Questions = new List<QuestionListDto>
            {
                new QuestionListDto
                {
                    Id = Guid.NewGuid(),
                    Technology = "C#",
                    Difficulty = DifficultyLevel.Easy,
                    QuestionText = "Test question",
                    Type = QuestionType.Technical,
                    Source = QuestionSource.Database,
                    CreatorName = "Test User",
                    CreatedAt = DateTime.UtcNow
                }
            },
            TotalCount = 1,
            PageNumber = 1,
            PageSize = 10
        };

        _mockQuestionService.Setup(s => s.GetQuestionsAsync(It.IsAny<QuestionQueryDto>()))
            .ReturnsAsync(expectedResult);

        // Act
        var result = await _controller.GetQuestions(query);

        // Assert
        var okResult = Assert.IsType<OkObjectResult>(result.Result);
        var returnValue = Assert.IsType<QuestionsPagedResultDto>(okResult.Value);
        Assert.Equal(expectedResult.TotalCount, returnValue.TotalCount);
        Assert.Single(returnValue.Questions);
    }

    [Fact]
    public async Task GetQuestions_WhenServiceThrows_ReturnsInternalServerError()
    {
        // Arrange
        var query = new QuestionQueryDto();
        _mockQuestionService.Setup(s => s.GetQuestionsAsync(It.IsAny<QuestionQueryDto>()))
            .ThrowsAsync(new Exception("Service error"));

        // Act
        var result = await _controller.GetQuestions(query);

        // Assert
        var statusResult = Assert.IsType<ObjectResult>(result.Result);
        Assert.Equal(500, statusResult.StatusCode);
    }

    [Fact]
    public async Task GetQuestion_WithValidId_ReturnsOkResult()
    {
        // Arrange
        var questionId = Guid.NewGuid();
        var expectedQuestion = new QuestionDetailsDto
        {
            Id = questionId,
            Technology = "C#",
            Difficulty = DifficultyLevel.Easy,
            QuestionText = "Test question",
            Answer = "Test answer",
            Type = QuestionType.Technical,
            Source = QuestionSource.Database,
            CreatorName = "Test User",
            CreatedAt = DateTime.UtcNow
        };

        _mockQuestionService.Setup(s => s.GetQuestionByIdAsync(questionId))
            .ReturnsAsync(expectedQuestion);

        // Act
        var result = await _controller.GetQuestion(questionId);

        // Assert
        var okResult = Assert.IsType<OkObjectResult>(result.Result);
        var returnValue = Assert.IsType<QuestionDetailsDto>(okResult.Value);
        Assert.Equal(questionId, returnValue.Id);
    }

    [Fact]
    public async Task GetQuestion_WithInvalidId_ReturnsNotFound()
    {
        // Arrange
        var questionId = Guid.NewGuid();
        _mockQuestionService.Setup(s => s.GetQuestionByIdAsync(questionId))
            .ReturnsAsync((QuestionDetailsDto?)null);

        // Act
        var result = await _controller.GetQuestion(questionId);

        // Assert
        var notFoundResult = Assert.IsType<NotFoundObjectResult>(result.Result);
        Assert.NotNull(notFoundResult.Value);
    }

    [Fact]
    public async Task CreateQuestion_WithValidData_ReturnsCreatedResult()
    {
        // Arrange
        var createDto = new CreateQuestionDto
        {
            Technology = "C#",
            Difficulty = DifficultyLevel.Easy,
            QuestionText = "Test question",
            Answer = "Test answer",
            Type = QuestionType.Technical
        };

        var createdQuestion = new QuestionDetailsDto
        {
            Id = Guid.NewGuid(),
            Technology = createDto.Technology,
            Difficulty = createDto.Difficulty,
            QuestionText = createDto.QuestionText,
            Answer = createDto.Answer,
            Type = createDto.Type,
            Source = QuestionSource.Database,
            CreatorName = "Test User",
            CreatedAt = DateTime.UtcNow
        };

        _mockQuestionService.Setup(s => s.QuestionExistsAsync(createDto.QuestionText, createDto.Technology))
            .ReturnsAsync(false);
        _mockQuestionService.Setup(s => s.CreateQuestionAsync(createDto, _testUserId))
            .ReturnsAsync(createdQuestion);

        // Act
        var result = await _controller.CreateQuestion(createDto);

        // Assert
        var createdResult = Assert.IsType<CreatedAtActionResult>(result.Result);
        var returnValue = Assert.IsType<QuestionDetailsDto>(createdResult.Value);
        Assert.Equal(createdQuestion.Id, returnValue.Id);
    }

    [Fact]
    public async Task CreateQuestion_WithExistingQuestion_ReturnsConflict()
    {
        // Arrange
        var createDto = new CreateQuestionDto
        {
            Technology = "C#",
            Difficulty = DifficultyLevel.Easy,
            QuestionText = "Existing question",
            Answer = "Test answer",
            Type = QuestionType.Technical
        };

        _mockQuestionService.Setup(s => s.QuestionExistsAsync(createDto.QuestionText, createDto.Technology))
            .ReturnsAsync(true);

        // Act
        var result = await _controller.CreateQuestion(createDto);

        // Assert
        var conflictResult = Assert.IsType<ConflictObjectResult>(result.Result);
        Assert.NotNull(conflictResult.Value);
    }

    [Fact]
    public async Task UpdateQuestion_WithValidData_ReturnsOkResult()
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

        var existingQuestion = new QuestionDetailsDto
        {
            Id = questionId,
            Technology = "C#",
            Difficulty = DifficultyLevel.Easy,
            QuestionText = "Original question",
            Answer = "Original answer",
            Type = QuestionType.Technical
        };

        var updatedQuestion = new QuestionDetailsDto
        {
            Id = questionId,
            Technology = updateDto.Technology,
            Difficulty = updateDto.Difficulty,
            QuestionText = updateDto.QuestionText,
            Answer = updateDto.Answer,
            Type = updateDto.Type
        };

        _mockQuestionService.Setup(s => s.GetQuestionByIdAsync(questionId))
            .ReturnsAsync(existingQuestion);
        _mockQuestionService.Setup(s => s.UpdateQuestionAsync(questionId, updateDto))
            .ReturnsAsync(updatedQuestion);

        // Act
        var result = await _controller.UpdateQuestion(questionId, updateDto);

        // Assert
        var okResult = Assert.IsType<OkObjectResult>(result.Result);
        var returnValue = Assert.IsType<QuestionDetailsDto>(okResult.Value);
        Assert.Equal(updateDto.QuestionText, returnValue.QuestionText);
    }

    [Fact]
    public async Task UpdateQuestion_WithInvalidId_ReturnsNotFound()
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

        _mockQuestionService.Setup(s => s.GetQuestionByIdAsync(questionId))
            .ReturnsAsync((QuestionDetailsDto?)null);

        // Act
        var result = await _controller.UpdateQuestion(questionId, updateDto);

        // Assert
        var notFoundResult = Assert.IsType<NotFoundObjectResult>(result.Result);
        Assert.NotNull(notFoundResult.Value);
    }

    [Fact]
    public async Task DeleteQuestion_WithValidId_ReturnsNoContent()
    {
        // Arrange
        var questionId = Guid.NewGuid();
        _mockQuestionService.Setup(s => s.DeleteQuestionAsync(questionId))
            .ReturnsAsync(true);

        // Act
        var result = await _controller.DeleteQuestion(questionId);

        // Assert
        Assert.IsType<NoContentResult>(result);
    }

    [Fact]
    public async Task DeleteQuestion_WithInvalidId_ReturnsNotFound()
    {
        // Arrange
        var questionId = Guid.NewGuid();
        _mockQuestionService.Setup(s => s.DeleteQuestionAsync(questionId))
            .ReturnsAsync(false);

        // Act
        var result = await _controller.DeleteQuestion(questionId);

        // Assert
        var notFoundResult = Assert.IsType<NotFoundObjectResult>(result);
        Assert.NotNull(notFoundResult.Value);
    }

    [Fact]
    public async Task GetQuestionsByTechnology_WithValidTechnology_ReturnsOkResult()
    {
        // Arrange
        var technology = "C#";
        var expectedQuestions = new List<QuestionListDto>
        {
            new QuestionListDto
            {
                Id = Guid.NewGuid(),
                Technology = technology,
                Difficulty = DifficultyLevel.Easy,
                QuestionText = "Test question",
                Type = QuestionType.Technical,
                Source = QuestionSource.Database,
                CreatorName = "Test User",
                CreatedAt = DateTime.UtcNow
            }
        };

        _mockQuestionService.Setup(s => s.GetQuestionsByTechnologyAsync(technology, null, null))
            .ReturnsAsync(expectedQuestions);

        // Act
        var result = await _controller.GetQuestionsByTechnology(technology);

        // Assert
        var okResult = Assert.IsType<OkObjectResult>(result.Result);
        var returnValue = Assert.IsType<List<QuestionListDto>>(okResult.Value);
        Assert.Single(returnValue);
        Assert.Equal(technology, returnValue[0].Technology);
    }

    [Fact]
    public async Task GetQuestionsByTechnologies_WithValidTechnologies_ReturnsOkResult()
    {
        // Arrange
        var technologies = new List<string> { "C#", "JavaScript" };
        var expectedQuestions = new List<QuestionListDto>
        {
            new QuestionListDto
            {
                Id = Guid.NewGuid(),
                Technology = "C#",
                Difficulty = DifficultyLevel.Easy,
                QuestionText = "C# question",
                Type = QuestionType.Technical,
                Source = QuestionSource.Database,
                CreatorName = "Test User",
                CreatedAt = DateTime.UtcNow
            },
            new QuestionListDto
            {
                Id = Guid.NewGuid(),
                Technology = "JavaScript",
                Difficulty = DifficultyLevel.Medium,
                QuestionText = "JS question",
                Type = QuestionType.Technical,
                Source = QuestionSource.Database,
                CreatorName = "Test User",
                CreatedAt = DateTime.UtcNow
            }
        };

        _mockQuestionService.Setup(s => s.GetQuestionsByTechnologiesAsync(technologies, null, null))
            .ReturnsAsync(expectedQuestions);

        // Act
        var result = await _controller.GetQuestionsByTechnologies(technologies);

        // Assert
        var okResult = Assert.IsType<OkObjectResult>(result.Result);
        var returnValue = Assert.IsType<List<QuestionListDto>>(okResult.Value);
        Assert.Equal(2, returnValue.Count);
    }

    [Fact]
    public async Task GetQuestionsByTechnologies_WithEmptyList_ReturnsBadRequest()
    {
        // Arrange
        var technologies = new List<string>();

        // Act
        var result = await _controller.GetQuestionsByTechnologies(technologies);

        // Assert
        var badRequestResult = Assert.IsType<BadRequestObjectResult>(result.Result);
        Assert.NotNull(badRequestResult.Value);
    }

    [Fact]
    public async Task GetTechnologies_ReturnsOkResult()
    {
        // Arrange
        var expectedTechnologies = new List<TechnologyListDto>
        {
            new TechnologyListDto { Technology = "C#", QuestionCount = 5 },
            new TechnologyListDto { Technology = "JavaScript", QuestionCount = 3 }
        };

        _mockQuestionService.Setup(s => s.GetTechnologiesAsync())
            .ReturnsAsync(expectedTechnologies);

        // Act
        var result = await _controller.GetTechnologies();

        // Assert
        var okResult = Assert.IsType<OkObjectResult>(result.Result);
        var returnValue = Assert.IsType<List<TechnologyListDto>>(okResult.Value);
        Assert.Equal(2, returnValue.Count);
    }

    [Fact]
    public async Task SearchQuestions_WithValidSearchText_ReturnsOkResult()
    {
        // Arrange
        var searchText = "class";
        var expectedQuestions = new List<QuestionListDto>
        {
            new QuestionListDto
            {
                Id = Guid.NewGuid(),
                Technology = "C#",
                Difficulty = DifficultyLevel.Easy,
                QuestionText = "What is a class?",
                Type = QuestionType.Technical,
                Source = QuestionSource.Database,
                CreatorName = "Test User",
                CreatedAt = DateTime.UtcNow
            }
        };

        _mockQuestionService.Setup(s => s.SearchQuestionsAsync(searchText, null, null))
            .ReturnsAsync(expectedQuestions);

        // Act
        var result = await _controller.SearchQuestions(searchText);

        // Assert
        var okResult = Assert.IsType<OkObjectResult>(result.Result);
        var returnValue = Assert.IsType<List<QuestionListDto>>(okResult.Value);
        Assert.Single(returnValue);
    }

    [Fact]
    public async Task SearchQuestions_WithEmptySearchText_ReturnsBadRequest()
    {
        // Act
        var result = await _controller.SearchQuestions("");

        // Assert
        var badRequestResult = Assert.IsType<BadRequestObjectResult>(result.Result);
        Assert.NotNull(badRequestResult.Value);
    }

    [Fact]
    public async Task GetRandomQuestions_WithValidRequest_ReturnsOkResult()
    {
        // Arrange
        var request = new RandomQuestionsRequestDto
        {
            Technologies = new List<string> { "C#", "JavaScript" },
            Difficulty = DifficultyLevel.Medium,
            Count = 5
        };

        var expectedQuestions = new List<QuestionListDto>
        {
            new QuestionListDto
            {
                Id = Guid.NewGuid(),
                Technology = "C#",
                Difficulty = DifficultyLevel.Medium,
                QuestionText = "Random C# question",
                Type = QuestionType.Technical,
                Source = QuestionSource.Database,
                CreatorName = "Test User",
                CreatedAt = DateTime.UtcNow
            }
        };

        _mockQuestionService.Setup(s => s.GetRandomQuestionsAsync(request.Technologies, request.Difficulty, request.Count))
            .ReturnsAsync(expectedQuestions);

        // Act
        var result = await _controller.GetRandomQuestions(request);

        // Assert
        var okResult = Assert.IsType<OkObjectResult>(result.Result);
        var returnValue = Assert.IsType<List<QuestionListDto>>(okResult.Value);
        Assert.Single(returnValue);
    }

    [Fact]
    public async Task GetRandomQuestions_WithInvalidCount_ReturnsBadRequest()
    {
        // Arrange
        var request = new RandomQuestionsRequestDto
        {
            Technologies = new List<string> { "C#" },
            Difficulty = DifficultyLevel.Medium,
            Count = 100 // Invalid count > 50
        };

        // Act
        var result = await _controller.GetRandomQuestions(request);

        // Assert
        var badRequestResult = Assert.IsType<BadRequestObjectResult>(result.Result);
        Assert.NotNull(badRequestResult.Value);
    }

    [Fact]
    public async Task GetQuestionsCount_ReturnsOkResult()
    {
        // Arrange
        var expectedCount = 10;
        _mockQuestionService.Setup(s => s.GetQuestionsCountAsync(null, null, null))
            .ReturnsAsync(expectedCount);

        // Act
        var result = await _controller.GetQuestionsCount();

        // Assert
        var okResult = Assert.IsType<OkObjectResult>(result.Result);
        var returnValue = Assert.IsType<int>(okResult.Value);
        Assert.Equal(expectedCount, returnValue);
    }
}