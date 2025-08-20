using InterviewApp.API.Middleware;
using InterviewApp.Core.Entities;
using InterviewApp.Infrastructure.Data;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.IdentityModel.Tokens;
using Serilog;
using System.Text;

var builder = WebApplication.CreateBuilder(args);

// Configure Serilog
Log.Logger = new LoggerConfiguration()
    .ReadFrom.Configuration(builder.Configuration)
    .Enrich.FromLogContext()
    .WriteTo.Console()
    .WriteTo.File("logs/interview-app-.txt", rollingInterval: RollingInterval.Day)
    .CreateLogger();

builder.Host.UseSerilog();

// Add services to the container
builder.Services.AddControllers();
builder.Services.AddEndpointsApiExplorer();
builder.Services.AddSwaggerGen(c =>
{
    c.SwaggerDoc("v1", new Microsoft.OpenApi.Models.OpenApiInfo
    {
        Title = "Interview App API",
        Version = "v1",
        Description = "API for Interview Taking App with AI Q&A Panel",
        Contact = new Microsoft.OpenApi.Models.OpenApiContact
        {
            Name = "Interview App Team",
            Email = "support@interviewapp.com"
        }
    });
    
    // Add JWT authentication to Swagger
    c.AddSecurityDefinition("Bearer", new Microsoft.OpenApi.Models.OpenApiSecurityScheme
    {
        Description = "JWT Authorization header using the Bearer scheme. Enter 'Bearer' [space] and then your token in the text input below.",
        Name = "Authorization",
        In = Microsoft.OpenApi.Models.ParameterLocation.Header,
        Type = Microsoft.OpenApi.Models.SecuritySchemeType.ApiKey,
        Scheme = "Bearer"
    });
    
    c.AddSecurityRequirement(new Microsoft.OpenApi.Models.OpenApiSecurityRequirement
    {
        {
            new Microsoft.OpenApi.Models.OpenApiSecurityScheme
            {
                Reference = new Microsoft.OpenApi.Models.OpenApiReference
                {
                    Type = Microsoft.OpenApi.Models.ReferenceType.SecurityScheme,
                    Id = "Bearer"
                }
            },
            Array.Empty<string>()
        }
    });
});

// Add memory cache
builder.Services.AddMemoryCache();

// Configure Entity Framework with PostgreSQL
builder.Services.AddDbContext<ApplicationDbContext>(options =>
    options.UseNpgsql(builder.Configuration.GetConnectionString("DefaultConnection")));

// Configure Identity
builder.Services.AddIdentity<User, IdentityRole<Guid>>(options =>
{
    // Password settings
    options.Password.RequireDigit = true;
    options.Password.RequireLowercase = true;
    options.Password.RequireNonAlphanumeric = false;
    options.Password.RequireUppercase = true;
    options.Password.RequiredLength = 8;

    // Lockout settings
    options.Lockout.DefaultLockoutTimeSpan = TimeSpan.FromMinutes(5);
    options.Lockout.MaxFailedAccessAttempts = 5;
    options.Lockout.AllowedForNewUsers = true;

    // User settings
    options.User.AllowedUserNameCharacters = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789-._@+";
    options.User.RequireUniqueEmail = true;
})
.AddEntityFrameworkStores<ApplicationDbContext>()
.AddDefaultTokenProviders();

// Configure JWT Authentication
var jwtSettings = builder.Configuration.GetSection("JwtSettings");
var secretKey = jwtSettings["SecretKey"] ?? throw new InvalidOperationException("JWT SecretKey is not configured");

builder.Services.AddAuthentication(options =>
{
    options.DefaultAuthenticateScheme = JwtBearerDefaults.AuthenticationScheme;
    options.DefaultChallengeScheme = JwtBearerDefaults.AuthenticationScheme;
})
.AddJwtBearer(options =>
{
    options.TokenValidationParameters = new TokenValidationParameters
    {
        ValidateIssuer = true,
        ValidateAudience = true,
        ValidateLifetime = true,
        ValidateIssuerSigningKey = true,
        ValidIssuer = jwtSettings["Issuer"],
        ValidAudience = jwtSettings["Audience"],
        IssuerSigningKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(secretKey)),
        ClockSkew = TimeSpan.Zero
    };

    // Configure JWT for SignalR
    options.Events = new JwtBearerEvents
    {
        OnMessageReceived = context =>
        {
            var accessToken = context.Request.Query["access_token"];
            var path = context.HttpContext.Request.Path;
            
            if (!string.IsNullOrEmpty(accessToken) && path.StartsWithSegments("/hubs"))
            {
                context.Token = accessToken;
            }
            return Task.CompletedTask;
        }
    };
});

// Configure Authorization
builder.Services.AddAuthorization(options =>
{
    options.AddPolicy("SuperAdminOnly", policy => policy.RequireRole("SuperAdmin"));
    options.AddPolicy("HROnly", policy => policy.RequireRole("HR"));
    options.AddPolicy("InterviewerOnly", policy => policy.RequireRole("Interviewer"));
    options.AddPolicy("HROrInterviewer", policy => policy.RequireRole("HR", "Interviewer"));
});

// Configure CORS
builder.Services.AddCors(options =>
{
    options.AddPolicy("AllowAngularApp", policy =>
    {
        policy.WithOrigins("http://localhost:4200", "https://localhost:4200")
              .AllowAnyHeader()
              .AllowAnyMethod()
              .AllowCredentials()
              .SetIsOriginAllowed(_ => true); // Allow SignalR connections
    });
});

// Register application services
builder.Services.AddScoped<InterviewApp.Core.Interfaces.IJwtService, InterviewApp.Infrastructure.Services.JwtService>();
builder.Services.AddScoped<InterviewApp.Core.Interfaces.IAuthService, InterviewApp.Infrastructure.Services.AuthService>();
builder.Services.AddScoped<InterviewApp.Core.Interfaces.IUserManagementService, InterviewApp.Infrastructure.Services.UserManagementService>();
builder.Services.AddScoped<InterviewApp.Core.Interfaces.IQuestionService, InterviewApp.Infrastructure.Services.QuestionService>();
builder.Services.AddScoped<InterviewApp.Core.Interfaces.IInterviewService, InterviewApp.Infrastructure.Services.InterviewService>();

// Register AI services
builder.Services.AddScoped<InterviewApp.Core.Interfaces.IAIConfigurationService, InterviewApp.Infrastructure.Services.AIConfigurationService>();
builder.Services.AddScoped<InterviewApp.Core.Interfaces.IAIService, InterviewApp.Infrastructure.Services.AIService>();

// Register AI providers
builder.Services.AddHttpClient<InterviewApp.Infrastructure.Services.AIProviders.OpenAIProvider>();
builder.Services.AddHttpClient<InterviewApp.Infrastructure.Services.AIProviders.ClaudeProvider>();
builder.Services.AddHttpClient<InterviewApp.Infrastructure.Services.AIProviders.GeminiProvider>();
builder.Services.AddHttpClient<InterviewApp.Infrastructure.Services.AIProviders.OllamaProvider>();

builder.Services.AddScoped<InterviewApp.Core.Interfaces.IAIProvider, InterviewApp.Infrastructure.Services.AIProviders.OpenAIProvider>();
builder.Services.AddScoped<InterviewApp.Core.Interfaces.IAIProvider, InterviewApp.Infrastructure.Services.AIProviders.ClaudeProvider>();
builder.Services.AddScoped<InterviewApp.Core.Interfaces.IAIProvider, InterviewApp.Infrastructure.Services.AIProviders.GeminiProvider>();
builder.Services.AddScoped<InterviewApp.Core.Interfaces.IAIProvider, InterviewApp.Infrastructure.Services.AIProviders.OllamaProvider>();

// Register SignalR services
builder.Services.AddScoped<InterviewApp.Core.Interfaces.IInterviewHubService, InterviewApp.Infrastructure.Services.InterviewHubService>();

// Register recording and transcription services
builder.Services.AddScoped<InterviewApp.Core.Interfaces.IFileStorageService, InterviewApp.Infrastructure.Services.FileStorageService>();
builder.Services.AddScoped<InterviewApp.Core.Interfaces.IRecordingService, InterviewApp.Infrastructure.Services.RecordingService>();
builder.Services.AddHttpClient<InterviewApp.Infrastructure.Services.TranscriptionService>();
builder.Services.AddScoped<InterviewApp.Core.Interfaces.ITranscriptionService, InterviewApp.Infrastructure.Services.TranscriptionService>();

// Register feedback and email services
builder.Services.AddScoped<InterviewApp.Core.Interfaces.IFeedbackService, InterviewApp.Infrastructure.Services.FeedbackService>();
builder.Services.AddScoped<InterviewApp.Core.Interfaces.IEmailService, InterviewApp.Infrastructure.Services.EmailService>();

// Register error reporting service
builder.Services.AddScoped<InterviewApp.Core.Interfaces.IErrorReportingService, InterviewApp.Infrastructure.Services.ErrorReportingService>();

// Add SignalR with JWT authentication
builder.Services.AddSignalR(options =>
{
    options.EnableDetailedErrors = builder.Environment.IsDevelopment();
    options.KeepAliveInterval = TimeSpan.FromSeconds(15);
    options.ClientTimeoutInterval = TimeSpan.FromSeconds(30);
});

// Add health checks
builder.Services.AddHealthChecks()
    .AddCheck<InterviewApp.API.HealthChecks.DatabaseHealthCheck>("database")
    .AddCheck<InterviewApp.API.HealthChecks.AIServiceHealthCheck>("ai-service")
    .AddCheck<InterviewApp.API.HealthChecks.FileStorageHealthCheck>("file-storage");

var app = builder.Build();

// Configure the HTTP request pipeline
if (app.Environment.IsDevelopment())
{
    app.UseDeveloperExceptionPage();
}
else
{
    app.UseExceptionHandler("/Error");
    app.UseHsts();
}

// Enable Swagger in all environments for testing
app.UseSwagger();
app.UseSwaggerUI(c =>
{
    c.SwaggerEndpoint("/swagger/v1/swagger.json", "Interview App API v1");
    c.RoutePrefix = "swagger";
});

app.UseHttpsRedirection();
app.UseSerilogRequestLogging();

// Add request logging middleware
app.UseMiddleware<InterviewApp.API.Middleware.RequestLoggingMiddleware>();

// Add global exception handling
app.UseMiddleware<GlobalExceptionMiddleware>();

app.UseCors("AllowAngularApp");

app.UseAuthentication();
app.UseAuthorization();

app.MapControllers();

// Map SignalR hubs
app.MapHub<InterviewApp.API.Hubs.InterviewHub>("/hubs/interview");

// Health check endpoints
app.MapHealthChecks("/health", new Microsoft.AspNetCore.Diagnostics.HealthChecks.HealthCheckOptions
{
    ResponseWriter = async (context, report) =>
    {
        context.Response.ContentType = "application/json";
        var response = new
        {
            status = report.Status.ToString(),
            timestamp = DateTime.UtcNow,
            duration = report.TotalDuration,
            checks = report.Entries.Select(entry => new
            {
                name = entry.Key,
                status = entry.Value.Status.ToString(),
                duration = entry.Value.Duration,
                description = entry.Value.Description,
                data = entry.Value.Data
            })
        };
        await context.Response.WriteAsync(System.Text.Json.JsonSerializer.Serialize(response, new System.Text.Json.JsonSerializerOptions
        {
            PropertyNamingPolicy = System.Text.Json.JsonNamingPolicy.CamelCase,
            WriteIndented = true
        }));
    }
});

app.MapHealthChecks("/health/ready", new Microsoft.AspNetCore.Diagnostics.HealthChecks.HealthCheckOptions
{
    Predicate = check => check.Tags.Contains("ready")
});

app.MapHealthChecks("/health/live", new Microsoft.AspNetCore.Diagnostics.HealthChecks.HealthCheckOptions
{
    Predicate = _ => false
});

try
{
    Log.Information("Starting Interview App API");
    
    // Initialize database and seed data (optional for development)
    try
    {
        using (var scope = app.Services.CreateScope())
        {
            await InterviewApp.Infrastructure.Data.SeedData.InitializeAsync(scope.ServiceProvider);
            
            // Verify database configuration
            var dbTestResult = await InterviewApp.Infrastructure.Data.DatabaseTestHelper.TestDatabaseConnectionAsync(scope.ServiceProvider);
            var entityTestResult = await InterviewApp.Infrastructure.Data.DatabaseTestHelper.VerifyEntityConfigurationAsync(scope.ServiceProvider);
            
            if (!dbTestResult || !entityTestResult)
            {
                Log.Warning("Database configuration tests failed");
            }
            else
            {
                Log.Information("Database configuration verified successfully");
            }
        }
    }
    catch (Exception dbEx)
    {
        Log.Warning(dbEx, "Database initialization failed. Application will start without database connectivity.");
    }
    
    app.Run();
}
catch (Exception ex)
{
    Log.Fatal(ex, "Application terminated unexpectedly");
}
finally
{
    Log.CloseAndFlush();
}

// Make Program class accessible for testing
public partial class Program { }