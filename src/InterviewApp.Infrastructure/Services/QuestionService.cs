using InterviewApp.Core.DTOs;
using InterviewApp.Core.Entities;
using InterviewApp.Core.Interfaces;
using InterviewApp.Infrastructure.Data;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;

namespace InterviewApp.Infrastructure.Services;

public class QuestionService : IQuestionService
{
    private readonly ApplicationDbContext _context;
    private readonly ILogger<QuestionService> _logger;

    public QuestionService(ApplicationDbContext context, ILogger<QuestionService> logger)
    {
        _context = context;
        _logger = logger;
    }

    public async Task<QuestionsPagedResultDto> GetQuestionsAsync(QuestionQueryDto query)
    {
        try
        {
            var questionsQuery = _context.Questions
                .Include(q => q.Creator)
                .AsQueryable();

            // Apply filters
            if (!string.IsNullOrEmpty(query.Search))
            {
                questionsQuery = questionsQuery.Where(q => 
                    q.QuestionText.Contains(query.Search) || 
                    q.Technology.Contains(query.Search));
            }

            if (!string.IsNullOrEmpty(query.Technology))
            {
                questionsQuery = questionsQuery.Where(q => q.Technology == query.Technology);
            }

            if (query.Difficulty.HasValue)
            {
                questionsQuery = questionsQuery.Where(q => q.Difficulty == query.Difficulty.Value);
            }

            if (query.Type.HasValue)
            {
                questionsQuery = questionsQuery.Where(q => q.Type == query.Type.Value);
            }

            if (query.Source.HasValue)
            {
                questionsQuery = questionsQuery.Where(q => q.Source == query.Source.Value);
            }

            // Apply sorting
            questionsQuery = query.SortBy.ToLower() switch
            {
                "technology" => query.SortDirection.ToLower() == "asc" 
                    ? questionsQuery.OrderBy(q => q.Technology)
                    : questionsQuery.OrderByDescending(q => q.Technology),
                "difficulty" => query.SortDirection.ToLower() == "asc"
                    ? questionsQuery.OrderBy(q => q.Difficulty)
                    : questionsQuery.OrderByDescending(q => q.Difficulty),
                "type" => query.SortDirection.ToLower() == "asc"
                    ? questionsQuery.OrderBy(q => q.Type)
                    : questionsQuery.OrderByDescending(q => q.Type),
                _ => query.SortDirection.ToLower() == "asc"
                    ? questionsQuery.OrderBy(q => q.CreatedAt)
                    : questionsQuery.OrderByDescending(q => q.CreatedAt)
            };

            var totalCount = await questionsQuery.CountAsync();

            var questions = await questionsQuery
                .Skip((query.PageNumber - 1) * query.PageSize)
                .Take(query.PageSize)
                .Select(q => new QuestionListDto
                {
                    Id = q.Id,
                    Technology = q.Technology,
                    Difficulty = q.Difficulty,
                    QuestionText = q.QuestionText,
                    Type = q.Type,
                    Source = q.Source,
                    CreatorName = $"{q.Creator.FirstName} {q.Creator.LastName}",
                    CreatedAt = q.CreatedAt
                })
                .ToListAsync();

            return new QuestionsPagedResultDto
            {
                Questions = questions,
                TotalCount = totalCount,
                PageNumber = query.PageNumber,
                PageSize = query.PageSize
            };
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error getting questions with query: {@Query}", query);
            throw;
        }
    }

    public async Task<QuestionDetailsDto?> GetQuestionByIdAsync(Guid questionId)
    {
        try
        {
            var question = await _context.Questions
                .Include(q => q.Creator)
                .FirstOrDefaultAsync(q => q.Id == questionId);

            if (question == null)
                return null;

            return new QuestionDetailsDto
            {
                Id = question.Id,
                Technology = question.Technology,
                Difficulty = question.Difficulty,
                QuestionText = question.QuestionText,
                Answer = question.Answer,
                Type = question.Type,
                Source = question.Source,
                Metadata = question.Metadata,
                CreatedBy = question.CreatedBy,
                CreatorName = $"{question.Creator.FirstName} {question.Creator.LastName}",
                CreatedAt = question.CreatedAt
            };
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error getting question by ID: {QuestionId}", questionId);
            throw;
        }
    }

    public async Task<QuestionDetailsDto> CreateQuestionAsync(CreateQuestionDto createQuestionDto, Guid createdBy)
    {
        try
        {
            var question = new Question
            {
                Id = Guid.NewGuid(),
                Technology = createQuestionDto.Technology,
                Difficulty = createQuestionDto.Difficulty,
                QuestionText = createQuestionDto.QuestionText,
                Answer = createQuestionDto.Answer,
                Type = createQuestionDto.Type,
                Source = QuestionSource.Database,
                Metadata = createQuestionDto.Metadata,
                CreatedBy = createdBy,
                CreatedAt = DateTime.UtcNow
            };

            _context.Questions.Add(question);
            await _context.SaveChangesAsync();

            // Reload with creator information
            var createdQuestion = await GetQuestionByIdAsync(question.Id);
            return createdQuestion!;
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error creating question: {@CreateQuestionDto}", createQuestionDto);
            throw;
        }
    }

    public async Task<QuestionDetailsDto> UpdateQuestionAsync(Guid questionId, UpdateQuestionDto updateQuestionDto)
    {
        try
        {
            var question = await _context.Questions.FindAsync(questionId);
            if (question == null)
                throw new ArgumentException($"Question with ID {questionId} not found");

            question.Technology = updateQuestionDto.Technology;
            question.Difficulty = updateQuestionDto.Difficulty;
            question.QuestionText = updateQuestionDto.QuestionText;
            question.Answer = updateQuestionDto.Answer;
            question.Type = updateQuestionDto.Type;
            question.Metadata = updateQuestionDto.Metadata;

            await _context.SaveChangesAsync();

            var updatedQuestion = await GetQuestionByIdAsync(questionId);
            return updatedQuestion!;
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error updating question {QuestionId}: {@UpdateQuestionDto}", questionId, updateQuestionDto);
            throw;
        }
    }

    public async Task<bool> DeleteQuestionAsync(Guid questionId)
    {
        try
        {
            var question = await _context.Questions.FindAsync(questionId);
            if (question == null)
                return false;

            _context.Questions.Remove(question);
            await _context.SaveChangesAsync();
            return true;
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error deleting question: {QuestionId}", questionId);
            throw;
        }
    }

    public async Task<List<QuestionListDto>> GetQuestionsByTechnologyAsync(string technology, DifficultyLevel? difficulty = null, QuestionType? type = null)
    {
        try
        {
            var query = _context.Questions
                .Include(q => q.Creator)
                .Where(q => q.Technology == technology);

            if (difficulty.HasValue)
                query = query.Where(q => q.Difficulty == difficulty.Value);

            if (type.HasValue)
                query = query.Where(q => q.Type == type.Value);

            return await query
                .OrderBy(q => q.Difficulty)
                .ThenBy(q => q.CreatedAt)
                .Select(q => new QuestionListDto
                {
                    Id = q.Id,
                    Technology = q.Technology,
                    Difficulty = q.Difficulty,
                    QuestionText = q.QuestionText,
                    Type = q.Type,
                    Source = q.Source,
                    CreatorName = $"{q.Creator.FirstName} {q.Creator.LastName}",
                    CreatedAt = q.CreatedAt
                })
                .ToListAsync();
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error getting questions by technology: {Technology}", technology);
            throw;
        }
    }

    public async Task<List<QuestionListDto>> GetQuestionsByTechnologiesAsync(List<string> technologies, DifficultyLevel? difficulty = null, QuestionType? type = null)
    {
        try
        {
            var query = _context.Questions
                .Include(q => q.Creator)
                .Where(q => technologies.Contains(q.Technology));

            if (difficulty.HasValue)
                query = query.Where(q => q.Difficulty == difficulty.Value);

            if (type.HasValue)
                query = query.Where(q => q.Type == type.Value);

            return await query
                .OrderBy(q => q.Technology)
                .ThenBy(q => q.Difficulty)
                .ThenBy(q => q.CreatedAt)
                .Select(q => new QuestionListDto
                {
                    Id = q.Id,
                    Technology = q.Technology,
                    Difficulty = q.Difficulty,
                    QuestionText = q.QuestionText,
                    Type = q.Type,
                    Source = q.Source,
                    CreatorName = $"{q.Creator.FirstName} {q.Creator.LastName}",
                    CreatedAt = q.CreatedAt
                })
                .ToListAsync();
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error getting questions by technologies: {@Technologies}", technologies);
            throw;
        }
    }

    public async Task<List<TechnologyListDto>> GetTechnologiesAsync()
    {
        try
        {
            return await _context.Questions
                .GroupBy(q => q.Technology)
                .Select(g => new TechnologyListDto
                {
                    Technology = g.Key,
                    QuestionCount = g.Count()
                })
                .OrderBy(t => t.Technology)
                .ToListAsync();
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error getting technologies");
            throw;
        }
    }

    public async Task<List<QuestionListDto>> SearchQuestionsAsync(string searchText, string? technology = null, DifficultyLevel? difficulty = null)
    {
        try
        {
            var query = _context.Questions
                .Include(q => q.Creator)
                .Where(q => q.QuestionText.Contains(searchText) || q.Answer.Contains(searchText));

            if (!string.IsNullOrEmpty(technology))
                query = query.Where(q => q.Technology == technology);

            if (difficulty.HasValue)
                query = query.Where(q => q.Difficulty == difficulty.Value);

            return await query
                .OrderByDescending(q => q.CreatedAt)
                .Select(q => new QuestionListDto
                {
                    Id = q.Id,
                    Technology = q.Technology,
                    Difficulty = q.Difficulty,
                    QuestionText = q.QuestionText,
                    Type = q.Type,
                    Source = q.Source,
                    CreatorName = $"{q.Creator.FirstName} {q.Creator.LastName}",
                    CreatedAt = q.CreatedAt
                })
                .ToListAsync();
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error searching questions with text: {SearchText}", searchText);
            throw;
        }
    }

    public async Task<List<QuestionListDto>> GetRandomQuestionsAsync(List<string> technologies, DifficultyLevel difficulty, int count)
    {
        try
        {
            var questions = await _context.Questions
                .Include(q => q.Creator)
                .Where(q => technologies.Contains(q.Technology) && q.Difficulty == difficulty)
                .OrderBy(q => Guid.NewGuid()) // Random ordering
                .Take(count)
                .Select(q => new QuestionListDto
                {
                    Id = q.Id,
                    Technology = q.Technology,
                    Difficulty = q.Difficulty,
                    QuestionText = q.QuestionText,
                    Type = q.Type,
                    Source = q.Source,
                    CreatorName = $"{q.Creator.FirstName} {q.Creator.LastName}",
                    CreatedAt = q.CreatedAt
                })
                .ToListAsync();

            return questions;
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error getting random questions for technologies: {@Technologies}", technologies);
            throw;
        }
    }

    public async Task<bool> QuestionExistsAsync(string questionText, string technology)
    {
        try
        {
            return await _context.Questions
                .AnyAsync(q => q.QuestionText == questionText && q.Technology == technology);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error checking if question exists: {QuestionText}, {Technology}", questionText, technology);
            throw;
        }
    }

    public async Task<int> GetQuestionsCountAsync(string? technology = null, DifficultyLevel? difficulty = null, QuestionType? type = null)
    {
        try
        {
            var query = _context.Questions.AsQueryable();

            if (!string.IsNullOrEmpty(technology))
                query = query.Where(q => q.Technology == technology);

            if (difficulty.HasValue)
                query = query.Where(q => q.Difficulty == difficulty.Value);

            if (type.HasValue)
                query = query.Where(q => q.Type == type.Value);

            return await query.CountAsync();
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error getting questions count");
            throw;
        }
    }
}