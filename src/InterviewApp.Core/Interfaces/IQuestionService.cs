using InterviewApp.Core.DTOs;
using InterviewApp.Core.Entities;

namespace InterviewApp.Core.Interfaces;

public interface IQuestionService
{
    /// <summary>
    /// Get paginated list of questions with optional filtering
    /// </summary>
    Task<QuestionsPagedResultDto> GetQuestionsAsync(QuestionQueryDto query);

    /// <summary>
    /// Get question by ID
    /// </summary>
    Task<QuestionDetailsDto?> GetQuestionByIdAsync(Guid questionId);

    /// <summary>
    /// Create a new question
    /// </summary>
    Task<QuestionDetailsDto> CreateQuestionAsync(CreateQuestionDto createQuestionDto, Guid createdBy);

    /// <summary>
    /// Update question information
    /// </summary>
    Task<QuestionDetailsDto> UpdateQuestionAsync(Guid questionId, UpdateQuestionDto updateQuestionDto);

    /// <summary>
    /// Delete question
    /// </summary>
    Task<bool> DeleteQuestionAsync(Guid questionId);

    /// <summary>
    /// Get questions by technology
    /// </summary>
    Task<List<QuestionListDto>> GetQuestionsByTechnologyAsync(string technology, DifficultyLevel? difficulty = null, QuestionType? type = null);

    /// <summary>
    /// Get questions by multiple technologies
    /// </summary>
    Task<List<QuestionListDto>> GetQuestionsByTechnologiesAsync(List<string> technologies, DifficultyLevel? difficulty = null, QuestionType? type = null);

    /// <summary>
    /// Get list of all technologies with question counts
    /// </summary>
    Task<List<TechnologyListDto>> GetTechnologiesAsync();

    /// <summary>
    /// Search questions by text
    /// </summary>
    Task<List<QuestionListDto>> SearchQuestionsAsync(string searchText, string? technology = null, DifficultyLevel? difficulty = null);

    /// <summary>
    /// Get random questions for interview
    /// </summary>
    Task<List<QuestionListDto>> GetRandomQuestionsAsync(List<string> technologies, DifficultyLevel difficulty, int count);

    /// <summary>
    /// Check if question exists by text and technology
    /// </summary>
    Task<bool> QuestionExistsAsync(string questionText, string technology);

    /// <summary>
    /// Get questions count by filters
    /// </summary>
    Task<int> GetQuestionsCountAsync(string? technology = null, DifficultyLevel? difficulty = null, QuestionType? type = null);
}