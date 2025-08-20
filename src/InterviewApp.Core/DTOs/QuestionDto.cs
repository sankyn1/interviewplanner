using System.ComponentModel.DataAnnotations;
using InterviewApp.Core.Entities;

namespace InterviewApp.Core.DTOs;

public class CreateQuestionDto
{
    [Required]
    [MaxLength(100)]
    public string Technology { get; set; } = string.Empty;

    [Required]
    public DifficultyLevel Difficulty { get; set; }

    [Required]
    public string QuestionText { get; set; } = string.Empty;

    [Required]
    public string Answer { get; set; } = string.Empty;

    [Required]
    public QuestionType Type { get; set; }

    public string Metadata { get; set; } = string.Empty;
}

public class UpdateQuestionDto
{
    [Required]
    [MaxLength(100)]
    public string Technology { get; set; } = string.Empty;

    [Required]
    public DifficultyLevel Difficulty { get; set; }

    [Required]
    public string QuestionText { get; set; } = string.Empty;

    [Required]
    public string Answer { get; set; } = string.Empty;

    [Required]
    public QuestionType Type { get; set; }

    public string Metadata { get; set; } = string.Empty;
}

public class QuestionListDto
{
    public Guid Id { get; set; }
    public string Technology { get; set; } = string.Empty;
    public DifficultyLevel Difficulty { get; set; }
    public string QuestionText { get; set; } = string.Empty;
    public QuestionType Type { get; set; }
    public QuestionSource Source { get; set; }
    public string CreatorName { get; set; } = string.Empty;
    public DateTime CreatedAt { get; set; }
}

public class QuestionDetailsDto : QuestionListDto
{
    public string Answer { get; set; } = string.Empty;
    public string Metadata { get; set; } = string.Empty;
    public Guid CreatedBy { get; set; }
}

public class QuestionsPagedResultDto
{
    public List<QuestionListDto> Questions { get; set; } = new();
    public int TotalCount { get; set; }
    public int PageNumber { get; set; }
    public int PageSize { get; set; }
    public int TotalPages => (int)Math.Ceiling((double)TotalCount / PageSize);
    public bool HasPreviousPage => PageNumber > 1;
    public bool HasNextPage => PageNumber < TotalPages;
}

public class QuestionQueryDto
{
    public string? Search { get; set; }
    public string? Technology { get; set; }
    public DifficultyLevel? Difficulty { get; set; }
    public QuestionType? Type { get; set; }
    public QuestionSource? Source { get; set; }
    public int PageNumber { get; set; } = 1;
    public int PageSize { get; set; } = 10;
    public string SortBy { get; set; } = "CreatedAt";
    public string SortDirection { get; set; } = "desc";
}

public class TechnologyListDto
{
    public string Technology { get; set; } = string.Empty;
    public int QuestionCount { get; set; }
}