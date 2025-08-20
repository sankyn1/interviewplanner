using InterviewApp.Core.DTOs;
using InterviewApp.Core.Entities;
using InterviewApp.Core.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using System.Security.Claims;

namespace InterviewApp.API.Controllers;

[ApiController]
[Route("api/[controller]")]
[Authorize]
public class QuestionController : ControllerBase
{
    private readonly IQuestionService _questionService;
    private readonly ILogger<QuestionController> _logger;

    public QuestionController(IQuestionService questionService, ILogger<QuestionController> logger)
    {
        _questionService = questionService;
        _logger = logger;
    }

    /// <summary>
    /// Get paginated list of questions with optional filtering
    /// </summary>
    [HttpGet]
    [Authorize(Roles = "SuperAdmin,HR,Interviewer")]
    public async Task<ActionResult<QuestionsPagedResultDto>> GetQuestions([FromQuery] QuestionQueryDto query)
    {
        try
        {
            var result = await _questionService.GetQuestionsAsync(query);
            return Ok(result);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error getting questions");
            return StatusCode(500, new { message = "An error occurred while retrieving questions" });
        }
    }

    /// <summary>
    /// Get question by ID
    /// </summary>
    [HttpGet("{id}")]
    [Authorize(Roles = "SuperAdmin,HR,Interviewer")]
    public async Task<ActionResult<QuestionDetailsDto>> GetQuestion(Guid id)
    {
        try
        {
            var question = await _questionService.GetQuestionByIdAsync(id);
            if (question == null)
                return NotFound(new { message = "Question not found" });

            return Ok(question);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error getting question {QuestionId}", id);
            return StatusCode(500, new { message = "An error occurred while retrieving the question" });
        }
    }

    /// <summary>
    /// Create a new question
    /// </summary>
    [HttpPost]
    [Authorize(Roles = "SuperAdmin,HR")]
    public async Task<ActionResult<QuestionDetailsDto>> CreateQuestion([FromBody] CreateQuestionDto createQuestionDto)
    {
        try
        {
            if (!ModelState.IsValid)
                return BadRequest(ModelState);

            var userId = GetCurrentUserId();
            if (userId == Guid.Empty)
                return Unauthorized(new { message = "Invalid user token" });

            // Check if question already exists
            var exists = await _questionService.QuestionExistsAsync(createQuestionDto.QuestionText, createQuestionDto.Technology);
            if (exists)
                return Conflict(new { message = "A question with the same text already exists for this technology" });

            var question = await _questionService.CreateQuestionAsync(createQuestionDto, userId);
            return CreatedAtAction(nameof(GetQuestion), new { id = question.Id }, question);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error creating question: {@CreateQuestionDto}", createQuestionDto);
            return StatusCode(500, new { message = "An error occurred while creating the question" });
        }
    }

    /// <summary>
    /// Update question
    /// </summary>
    [HttpPut("{id}")]
    [Authorize(Roles = "SuperAdmin,HR")]
    public async Task<ActionResult<QuestionDetailsDto>> UpdateQuestion(Guid id, [FromBody] UpdateQuestionDto updateQuestionDto)
    {
        try
        {
            if (!ModelState.IsValid)
                return BadRequest(ModelState);

            var existingQuestion = await _questionService.GetQuestionByIdAsync(id);
            if (existingQuestion == null)
                return NotFound(new { message = "Question not found" });

            var question = await _questionService.UpdateQuestionAsync(id, updateQuestionDto);
            return Ok(question);
        }
        catch (ArgumentException ex)
        {
            return NotFound(new { message = ex.Message });
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error updating question {QuestionId}: {@UpdateQuestionDto}", id, updateQuestionDto);
            return StatusCode(500, new { message = "An error occurred while updating the question" });
        }
    }

    /// <summary>
    /// Delete question
    /// </summary>
    [HttpDelete("{id}")]
    [Authorize(Roles = "SuperAdmin,HR")]
    public async Task<ActionResult> DeleteQuestion(Guid id)
    {
        try
        {
            var result = await _questionService.DeleteQuestionAsync(id);
            if (!result)
                return NotFound(new { message = "Question not found" });

            return NoContent();
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error deleting question {QuestionId}", id);
            return StatusCode(500, new { message = "An error occurred while deleting the question" });
        }
    }

    /// <summary>
    /// Get questions by technology
    /// </summary>
    [HttpGet("by-technology/{technology}")]
    [Authorize(Roles = "SuperAdmin,HR,Interviewer")]
    public async Task<ActionResult<List<QuestionListDto>>> GetQuestionsByTechnology(
        string technology,
        [FromQuery] DifficultyLevel? difficulty = null,
        [FromQuery] QuestionType? type = null)
    {
        try
        {
            var questions = await _questionService.GetQuestionsByTechnologyAsync(technology, difficulty, type);
            return Ok(questions);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error getting questions by technology: {Technology}", technology);
            return StatusCode(500, new { message = "An error occurred while retrieving questions" });
        }
    }

    /// <summary>
    /// Get questions by multiple technologies
    /// </summary>
    [HttpPost("by-technologies")]
    [Authorize(Roles = "SuperAdmin,HR,Interviewer")]
    public async Task<ActionResult<List<QuestionListDto>>> GetQuestionsByTechnologies(
        [FromBody] List<string> technologies,
        [FromQuery] DifficultyLevel? difficulty = null,
        [FromQuery] QuestionType? type = null)
    {
        try
        {
            if (technologies == null || !technologies.Any())
                return BadRequest(new { message = "Technologies list cannot be empty" });

            var questions = await _questionService.GetQuestionsByTechnologiesAsync(technologies, difficulty, type);
            return Ok(questions);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error getting questions by technologies: {@Technologies}", technologies);
            return StatusCode(500, new { message = "An error occurred while retrieving questions" });
        }
    }

    /// <summary>
    /// Get list of all technologies
    /// </summary>
    [HttpGet("technologies")]
    [Authorize(Roles = "SuperAdmin,HR,Interviewer")]
    public async Task<ActionResult<List<TechnologyListDto>>> GetTechnologies()
    {
        try
        {
            var technologies = await _questionService.GetTechnologiesAsync();
            return Ok(technologies);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error getting technologies");
            return StatusCode(500, new { message = "An error occurred while retrieving technologies" });
        }
    }

    /// <summary>
    /// Search questions by text
    /// </summary>
    [HttpGet("search")]
    [Authorize(Roles = "SuperAdmin,HR,Interviewer")]
    public async Task<ActionResult<List<QuestionListDto>>> SearchQuestions(
        [FromQuery] string searchText,
        [FromQuery] string? technology = null,
        [FromQuery] DifficultyLevel? difficulty = null)
    {
        try
        {
            if (string.IsNullOrWhiteSpace(searchText))
                return BadRequest(new { message = "Search text is required" });

            var questions = await _questionService.SearchQuestionsAsync(searchText, technology, difficulty);
            return Ok(questions);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error searching questions with text: {SearchText}", searchText);
            return StatusCode(500, new { message = "An error occurred while searching questions" });
        }
    }

    /// <summary>
    /// Get random questions for interview
    /// </summary>
    [HttpPost("random")]
    [Authorize(Roles = "SuperAdmin,HR,Interviewer")]
    public async Task<ActionResult<List<QuestionListDto>>> GetRandomQuestions(
        [FromBody] RandomQuestionsRequestDto request)
    {
        try
        {
            if (!ModelState.IsValid)
                return BadRequest(ModelState);

            if (request.Technologies == null || !request.Technologies.Any())
                return BadRequest(new { message = "Technologies list cannot be empty" });

            if (request.Count <= 0 || request.Count > 50)
                return BadRequest(new { message = "Count must be between 1 and 50" });

            var questions = await _questionService.GetRandomQuestionsAsync(request.Technologies, request.Difficulty, request.Count);
            return Ok(questions);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error getting random questions: {@Request}", request);
            return StatusCode(500, new { message = "An error occurred while retrieving random questions" });
        }
    }

    /// <summary>
    /// Get questions count by filters
    /// </summary>
    [HttpGet("count")]
    [Authorize(Roles = "SuperAdmin,HR,Interviewer")]
    public async Task<ActionResult<int>> GetQuestionsCount(
        [FromQuery] string? technology = null,
        [FromQuery] DifficultyLevel? difficulty = null,
        [FromQuery] QuestionType? type = null)
    {
        try
        {
            var count = await _questionService.GetQuestionsCountAsync(technology, difficulty, type);
            return Ok(count);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error getting questions count");
            return StatusCode(500, new { message = "An error occurred while getting questions count" });
        }
    }

    private Guid GetCurrentUserId()
    {
        var userIdClaim = User.FindFirst(ClaimTypes.NameIdentifier)?.Value;
        return Guid.TryParse(userIdClaim, out var userId) ? userId : Guid.Empty;
    }
}

public class RandomQuestionsRequestDto
{
    public List<string> Technologies { get; set; } = new();
    public DifficultyLevel Difficulty { get; set; }
    public int Count { get; set; }
}