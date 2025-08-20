using InterviewApp.Core.Entities;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;

namespace InterviewApp.Infrastructure.Data;

public static class SeedData
{
    public static async Task InitializeAsync(IServiceProvider serviceProvider)
    {
        using var scope = serviceProvider.CreateScope();
        var context = scope.ServiceProvider.GetRequiredService<ApplicationDbContext>();
        var userManager = scope.ServiceProvider.GetRequiredService<UserManager<User>>();
        var roleManager = scope.ServiceProvider.GetRequiredService<RoleManager<IdentityRole<Guid>>>();
        var logger = scope.ServiceProvider.GetRequiredService<ILogger<ApplicationDbContext>>();

        try
        {
            // Ensure database is created
            await context.Database.MigrateAsync();

            // Seed roles
            await SeedRolesAsync(roleManager, logger);

            // Seed users
            await SeedUsersAsync(userManager, logger);

            // Seed questions
            await SeedQuestionsAsync(context, userManager, logger);

            await context.SaveChangesAsync();
        }
        catch (Exception ex)
        {
            logger.LogError(ex, "An error occurred while seeding the database");
            throw;
        }
    }

    private static async Task SeedRolesAsync(RoleManager<IdentityRole<Guid>> roleManager, ILogger logger)
    {
        var roles = new[] { "SuperAdmin", "HR", "Interviewer" };

        foreach (var role in roles)
        {
            if (!await roleManager.RoleExistsAsync(role))
            {
                var identityRole = new IdentityRole<Guid>(role);
                await roleManager.CreateAsync(identityRole);
                logger.LogInformation("Created role: {Role}", role);
            }
        }
    }

    private static async Task SeedUsersAsync(UserManager<User> userManager, ILogger logger)
    {
        // Seed Super Admin
        var superAdmin = await userManager.FindByEmailAsync("admin@interviewapp.com");
        if (superAdmin == null)
        {
            superAdmin = new User
            {
                UserName = "admin@interviewapp.com",
                Email = "admin@interviewapp.com",
                FirstName = "Super",
                LastName = "Admin",
                Role = UserRole.SuperAdmin,
                EmailConfirmed = true,
                IsActive = true
            };

            var result = await userManager.CreateAsync(superAdmin, "Admin@123");
            if (result.Succeeded)
            {
                await userManager.AddToRoleAsync(superAdmin, "SuperAdmin");
                logger.LogInformation("Created Super Admin user");
            }
            else
            {
                logger.LogError("Failed to create Super Admin: {Errors}", string.Join(", ", result.Errors.Select(e => e.Description)));
            }
        }

        // Seed HR User
        var hrUser = await userManager.FindByEmailAsync("hr@interviewapp.com");
        if (hrUser == null)
        {
            hrUser = new User
            {
                UserName = "hr@interviewapp.com",
                Email = "hr@interviewapp.com",
                FirstName = "HR",
                LastName = "Manager",
                Role = UserRole.HR,
                EmailConfirmed = true,
                IsActive = true
            };

            var result = await userManager.CreateAsync(hrUser, "Hr@123456789");
            if (result.Succeeded)
            {
                await userManager.AddToRoleAsync(hrUser, "HR");
                logger.LogInformation("Created HR user");
            }
            else
            {
                logger.LogError("Failed to create HR user: {Errors}", string.Join(", ", result.Errors.Select(e => e.Description)));
            }
        }

        // Seed Interviewer User
        var interviewer = await userManager.FindByEmailAsync("interviewer@interviewapp.com");
        if (interviewer == null)
        {
            interviewer = new User
            {
                UserName = "interviewer@interviewapp.com",
                Email = "interviewer@interviewapp.com",
                FirstName = "Senior",
                LastName = "Interviewer",
                Role = UserRole.Interviewer,
                EmailConfirmed = true,
                IsActive = true
            };

            var result = await userManager.CreateAsync(interviewer, "Interviewer@123");
            if (result.Succeeded)
            {
                await userManager.AddToRoleAsync(interviewer, "Interviewer");
                logger.LogInformation("Created Interviewer user");
            }
            else
            {
                logger.LogError("Failed to create Interviewer user: {Errors}", string.Join(", ", result.Errors.Select(e => e.Description)));
            }
        }
    }

    private static async Task SeedQuestionsAsync(ApplicationDbContext context, UserManager<User> userManager, ILogger logger)
    {
        if (await context.Questions.AnyAsync())
        {
            return; // Questions already seeded
        }

        var superAdmin = await userManager.FindByEmailAsync("admin@interviewapp.com");
        if (superAdmin == null)
        {
            logger.LogWarning("Super Admin not found, skipping question seeding");
            return;
        }

        var questions = new List<Question>
        {
            // C# Questions
            new Question
            {
                Id = Guid.NewGuid(),
                Technology = "C#",
                Difficulty = DifficultyLevel.Easy,
                QuestionText = "What is the difference between value types and reference types in C#?",
                Answer = "Value types store data directly and are allocated on the stack, while reference types store a reference to the data and are allocated on the heap. Examples: int (value type), string (reference type).",
                Type = QuestionType.Technical,
                Source = QuestionSource.Database,
                CreatedBy = superAdmin.Id,
                Metadata = "{\"tags\": [\"basics\", \"memory\"]}"
            },
            new Question
            {
                Id = Guid.NewGuid(),
                Technology = "C#",
                Difficulty = DifficultyLevel.Medium,
                QuestionText = "Explain the concept of async/await in C# and when you would use it.",
                Answer = "Async/await is used for asynchronous programming, allowing methods to run without blocking the calling thread. Use it for I/O operations, web requests, or any long-running operations to improve application responsiveness.",
                Type = QuestionType.Technical,
                Source = QuestionSource.Database,
                CreatedBy = superAdmin.Id,
                Metadata = "{\"tags\": [\"async\", \"threading\"]}"
            },
            new Question
            {
                Id = Guid.NewGuid(),
                Technology = "C#",
                Difficulty = DifficultyLevel.Hard,
                QuestionText = "Implement a generic repository pattern with Entity Framework Core.",
                Answer = "Create an IRepository<T> interface with CRUD operations, implement it with EF Core DbContext, use constraints where T : class, and implement methods like GetById, GetAll, Add, Update, Delete with proper async patterns.",
                Type = QuestionType.Coding,
                Source = QuestionSource.Database,
                CreatedBy = superAdmin.Id,
                Metadata = "{\"tags\": [\"patterns\", \"ef-core\", \"generics\"]}"
            },

            // JavaScript Questions
            new Question
            {
                Id = Guid.NewGuid(),
                Technology = "JavaScript",
                Difficulty = DifficultyLevel.Easy,
                QuestionText = "What is the difference between let, const, and var in JavaScript?",
                Answer = "var has function scope and is hoisted, let has block scope and is not hoisted, const has block scope, is not hoisted, and cannot be reassigned after declaration.",
                Type = QuestionType.Technical,
                Source = QuestionSource.Database,
                CreatedBy = superAdmin.Id,
                Metadata = "{\"tags\": [\"variables\", \"scope\"]}"
            },
            new Question
            {
                Id = Guid.NewGuid(),
                Technology = "JavaScript",
                Difficulty = DifficultyLevel.Medium,
                QuestionText = "Explain closures in JavaScript with an example.",
                Answer = "A closure is when an inner function has access to variables from its outer function's scope even after the outer function has returned. Example: function outer() { let x = 10; return function inner() { return x; }; }",
                Type = QuestionType.Technical,
                Source = QuestionSource.Database,
                CreatedBy = superAdmin.Id,
                Metadata = "{\"tags\": [\"closures\", \"scope\"]}"
            },

            // Angular Questions
            new Question
            {
                Id = Guid.NewGuid(),
                Technology = "Angular",
                Difficulty = DifficultyLevel.Easy,
                QuestionText = "What is Angular and what are its key features?",
                Answer = "Angular is a TypeScript-based web framework. Key features include: component-based architecture, dependency injection, two-way data binding, routing, HTTP client, and CLI tools.",
                Type = QuestionType.Technical,
                Source = QuestionSource.Database,
                CreatedBy = superAdmin.Id,
                Metadata = "{\"tags\": [\"basics\", \"framework\"]}"
            },
            new Question
            {
                Id = Guid.NewGuid(),
                Technology = "Angular",
                Difficulty = DifficultyLevel.Medium,
                QuestionText = "Explain the difference between OnInit and constructor in Angular components.",
                Answer = "Constructor is called when the component class is instantiated, before Angular initializes the component. OnInit is called after Angular initializes the component's data-bound properties and is the recommended place for initialization logic.",
                Type = QuestionType.Technical,
                Source = QuestionSource.Database,
                CreatedBy = superAdmin.Id,
                Metadata = "{\"tags\": [\"lifecycle\", \"components\"]}"
            },

            // SQL Questions
            new Question
            {
                Id = Guid.NewGuid(),
                Technology = "SQL",
                Difficulty = DifficultyLevel.Easy,
                QuestionText = "What is the difference between INNER JOIN and LEFT JOIN?",
                Answer = "INNER JOIN returns only rows that have matching values in both tables. LEFT JOIN returns all rows from the left table and matching rows from the right table, with NULL values for non-matching rows from the right table.",
                Type = QuestionType.Technical,
                Source = QuestionSource.Database,
                CreatedBy = superAdmin.Id,
                Metadata = "{\"tags\": [\"joins\", \"basics\"]}"
            },
            new Question
            {
                Id = Guid.NewGuid(),
                Technology = "SQL",
                Difficulty = DifficultyLevel.Medium,
                QuestionText = "Write a query to find the second highest salary from an Employee table.",
                Answer = "SELECT MAX(salary) FROM Employee WHERE salary < (SELECT MAX(salary) FROM Employee); OR SELECT salary FROM Employee ORDER BY salary DESC LIMIT 1 OFFSET 1;",
                Type = QuestionType.Coding,
                Source = QuestionSource.Database,
                CreatedBy = superAdmin.Id,
                Metadata = "{\"tags\": [\"queries\", \"subqueries\"]}"
            },

            // Behavioral Questions
            new Question
            {
                Id = Guid.NewGuid(),
                Technology = "General",
                Difficulty = DifficultyLevel.Easy,
                QuestionText = "Tell me about a challenging project you worked on and how you overcame the difficulties.",
                Answer = "Look for specific examples, problem-solving approach, collaboration skills, learning from challenges, and measurable outcomes. Good answers show resilience and growth mindset.",
                Type = QuestionType.Behavioral,
                Source = QuestionSource.Database,
                CreatedBy = superAdmin.Id,
                Metadata = "{\"tags\": [\"problem-solving\", \"experience\"]}"
            },
            new Question
            {
                Id = Guid.NewGuid(),
                Technology = "General",
                Difficulty = DifficultyLevel.Medium,
                QuestionText = "How do you handle conflicting priorities and tight deadlines?",
                Answer = "Look for time management skills, prioritization strategies, communication with stakeholders, ability to negotiate deadlines, and stress management techniques.",
                Type = QuestionType.Behavioral,
                Source = QuestionSource.Database,
                CreatedBy = superAdmin.Id,
                Metadata = "{\"tags\": [\"time-management\", \"priorities\"]}"
            }
        };

        context.Questions.AddRange(questions);
        logger.LogInformation("Seeded {Count} questions", questions.Count);
    }
}