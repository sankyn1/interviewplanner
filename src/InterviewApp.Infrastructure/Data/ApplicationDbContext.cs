using InterviewApp.Core.Entities;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Identity.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore;
using System.Text.Json;

namespace InterviewApp.Infrastructure.Data;

public class ApplicationDbContext : IdentityDbContext<User, IdentityRole<Guid>, Guid>
{
    public ApplicationDbContext(DbContextOptions<ApplicationDbContext> options) : base(options)
    {
    }

    public DbSet<Interview> Interviews { get; set; }
    public DbSet<Question> Questions { get; set; }
    public DbSet<InterviewSession> InterviewSessions { get; set; }
    public DbSet<Feedback> Feedbacks { get; set; }
    public DbSet<AIConfiguration> AIConfigurations { get; set; }
    public DbSet<AIUsageLog> AIUsageLogs { get; set; }
    public DbSet<RefreshToken> RefreshTokens { get; set; }
    public DbSet<GuestToken> GuestTokens { get; set; }

    protected override void OnModelCreating(ModelBuilder builder)
    {
        base.OnModelCreating(builder);

        // User entity configuration
        builder.Entity<User>(entity =>
        {
            entity.Property(e => e.FirstName).HasMaxLength(100).IsRequired();
            entity.Property(e => e.LastName).HasMaxLength(100).IsRequired();
            entity.Property(e => e.Role).HasConversion<string>();
            entity.HasIndex(e => e.Email).IsUnique();
        });

        // Interview entity configuration
        builder.Entity<Interview>(entity =>
        {
            entity.HasKey(e => e.Id);
            entity.Property(e => e.CandidateName).HasMaxLength(200).IsRequired();
            entity.Property(e => e.CandidateEmail).HasMaxLength(200).IsRequired();
            entity.Property(e => e.RequiredTechnologies)
                .HasConversion(
                    v => JsonSerializer.Serialize(v, (JsonSerializerOptions?)null),
                    v => JsonSerializer.Deserialize<List<string>>(v, (JsonSerializerOptions?)null) ?? new List<string>())
                .Metadata.SetValueComparer(new Microsoft.EntityFrameworkCore.ChangeTracking.ValueComparer<List<string>>(
                    (c1, c2) => c1!.SequenceEqual(c2!),
                    c => c.Aggregate(0, (a, v) => HashCode.Combine(a, v.GetHashCode())),
                    c => c.ToList()));
            entity.Property(e => e.ExperienceLevel).HasConversion<string>();
            entity.Property(e => e.Status).HasConversion<string>();

            // Relationships
            entity.HasOne(e => e.HR)
                .WithMany(u => u.HRInterviews)
                .HasForeignKey(e => e.HRId)
                .OnDelete(DeleteBehavior.Restrict);

            entity.HasOne(e => e.Interviewer)
                .WithMany(u => u.InterviewerInterviews)
                .HasForeignKey(e => e.InterviewerId)
                .OnDelete(DeleteBehavior.Restrict);

            entity.HasOne(e => e.Session)
                .WithOne(s => s.Interview)
                .HasForeignKey<InterviewSession>(s => s.InterviewId);
        });

        // Question entity configuration
        builder.Entity<Question>(entity =>
        {
            entity.HasKey(e => e.Id);
            entity.Property(e => e.Technology).HasMaxLength(100).IsRequired();
            entity.Property(e => e.Difficulty).HasConversion<string>();
            entity.Property(e => e.Type).HasConversion<string>();
            entity.Property(e => e.Source).HasConversion<string>();
            entity.Property(e => e.QuestionText).IsRequired();
            entity.Property(e => e.Answer).IsRequired();

            entity.HasOne(e => e.Creator)
                .WithMany(u => u.CreatedQuestions)
                .HasForeignKey(e => e.CreatedBy)
                .OnDelete(DeleteBehavior.Restrict);
        });

        // InterviewSession entity configuration
        builder.Entity<InterviewSession>(entity =>
        {
            entity.HasKey(e => e.Id);
            entity.Property(e => e.Status).HasConversion<string>();

            entity.HasOne(e => e.Feedback)
                .WithOne(f => f.InterviewSession)
                .HasForeignKey<Feedback>(f => f.InterviewSessionId);
        });

        // Feedback entity configuration
        builder.Entity<Feedback>(entity =>
        {
            entity.HasKey(e => e.Id);

            entity.HasOne(e => e.Interviewer)
                .WithMany(u => u.InterviewerFeedbacks)
                .HasForeignKey(e => e.InterviewerId)
                .OnDelete(DeleteBehavior.Restrict);
        });

        // AIConfiguration entity configuration
        builder.Entity<AIConfiguration>(entity =>
        {
            entity.HasKey(e => e.Id);
            entity.Property(e => e.ProviderName).HasMaxLength(100).IsRequired();
            entity.Property(e => e.EncryptedApiKey).IsRequired();

            entity.HasOne(e => e.Creator)
                .WithMany(u => u.AIConfigurations)
                .HasForeignKey(e => e.CreatedBy)
                .OnDelete(DeleteBehavior.Restrict);
        });

        // AIUsageLog entity configuration
        builder.Entity<AIUsageLog>(entity =>
        {
            entity.HasKey(e => e.Id);
            entity.Property(e => e.AIProvider).HasMaxLength(100).IsRequired();
            entity.Property(e => e.OperationType).HasMaxLength(100).IsRequired();
            entity.Property(e => e.Cost).HasPrecision(10, 4);

            entity.HasOne(e => e.User)
                .WithMany(u => u.AIUsageLogs)
                .HasForeignKey(e => e.UserId)
                .OnDelete(DeleteBehavior.Restrict);
        });

        // RefreshToken entity configuration
        builder.Entity<RefreshToken>(entity =>
        {
            entity.HasKey(e => e.Id);
            entity.Property(e => e.Token).HasMaxLength(500).IsRequired();
            entity.HasIndex(e => e.Token).IsUnique();

            entity.HasOne(e => e.User)
                .WithMany()
                .HasForeignKey(e => e.UserId)
                .OnDelete(DeleteBehavior.Cascade);
        });

        // GuestToken entity configuration
        builder.Entity<GuestToken>(entity =>
        {
            entity.HasKey(e => e.Id);
            entity.Property(e => e.Token).HasMaxLength(500).IsRequired();
            entity.Property(e => e.CandidateName).HasMaxLength(200).IsRequired();
            entity.Property(e => e.CandidateEmail).HasMaxLength(200).IsRequired();
            entity.HasIndex(e => e.Token).IsUnique();

            entity.HasOne(e => e.Interview)
                .WithMany()
                .HasForeignKey(e => e.InterviewId)
                .OnDelete(DeleteBehavior.Cascade);
        });
    }
}