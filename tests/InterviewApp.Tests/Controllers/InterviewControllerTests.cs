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

public class InterviewControllerTests
{
    private readonly Mock<IInterviewService> _mockInterviewService;
    private readonly Mock<ILogger<InterviewController>> _mockLogger;
    private readonly InterviewController _controller;
    private readonly Guid _testUserId = Guid.NewGuid();
    private readonly Guid _testInterviewId = Guid.NewGuid();

    public InterviewControllerTests()
    {
        _mockInterviewService = new Mock<IInterviewService>();
        _mockLogger = new Mock<ILogger<InterviewController>>();
        _controller = new InterviewController(_mockInterviewService.Object, _mockLogger.Object);

        // Setup user context
        var claims = new List<Claim>
        {
            new(ClaimTypes.NameIdentifier, _testUserId.ToString()),
            new(ClaimTypes.Role, UserRole.HR.ToString())
        };
        var identity = new ClaimsIdentity(claims, "TestAuthType");
        var claimsPrincipal = new ClaimsPrincipal(identity);

        _controller.ControllerContext = new ControllerContext
        {
            HttpContext = new DefaultHttpContext { User = claimsPrincipal }
        };
    }

    [Fact]
    public async Task CreateInterview_ValidRequest_ReturnsCreatedResult()
    {
        // Arrange
        var createDto = new CreateInterviewDto
        {
            InterviewerId = Guid.NewGuid(),
            CandidateName = "John Doe",
            CandidateEmail = "john.doe@example.com",
            RequiredTechnologies = new List<string> { "C#", "Angular" },
            ExperienceLevel = ExperienceLevel.Mid,
            ScheduledAt = DateTime.UtcNow.AddDays(1)
        };

        var expectedInterview = new InterviewDto
        {
            Id = _testInterviewId,
            HRId = _testUserId,
            InterviewerId = createDto.InterviewerId,
            CandidateName = createDto.CandidateName,
            CandidateEmail = createDto.CandidateEmail,
            RequiredTechnologies = createDto.RequiredTechnologies,
            ExperienceLevel = createDto.ExperienceLevel,
            ScheduledAt = createDto.ScheduledAt,
            Status = InterviewStatus.Scheduled,
            CreatedAt = DateTime.UtcNow
        };

        _mockInterviewService
            .Setup(s => s.CreateInterviewAsync(createDto, _testUserId))
            .ReturnsAsync(expectedInterview);

        // Act
        var result = await _controller.CreateInterview(createDto);

        // Assert
        var createdResult = Assert.IsType<CreatedAtActionResult>(result.Result);
        var returnedInterview = Assert.IsType<InterviewDto>(createdResult.Value);
        Assert.Equal(_testInterviewId, returnedInterview.Id);
        Assert.Equal(createDto.CandidateName, returnedInterview.CandidateName);
    }

    [Fact]
    public async Task CreateInterview_InvalidInterviewer_ReturnsBadRequest()
    {
        // Arrange
        var createDto = new CreateInterviewDto
        {
            InterviewerId = Guid.NewGuid(),
            CandidateName = "John Doe",
            CandidateEmail = "john.doe@example.com"
        };

        _mockInterviewService
            .Setup(s => s.CreateInterviewAsync(createDto, _testUserId))
            .ThrowsAsync(new ArgumentException("Invalid interviewer specified"));

        // Act
        var result = await _controller.CreateInterview(createDto);

        // Assert
        var badRequestResult = Assert.IsType<BadRequestObjectResult>(result.Result);
        var errorResponse = badRequestResult.Value;
        Assert.NotNull(errorResponse);
    }

    [Fact]
    public async Task GetInterview_ValidId_ReturnsInterview()
    {
        // Arrange
        var expectedInterview = new InterviewDto
        {
            Id = _testInterviewId,
            HRId = _testUserId,
            CandidateName = "John Doe",
            Status = InterviewStatus.Scheduled
        };

        _mockInterviewService
            .Setup(s => s.CanUserAccessInterviewAsync(_testInterviewId, _testUserId, UserRole.HR))
            .ReturnsAsync(true);

        _mockInterviewService
            .Setup(s => s.GetInterviewByIdAsync(_testInterviewId))
            .ReturnsAsync(expectedInterview);

        // Act
        var result = await _controller.GetInterview(_testInterviewId);

        // Assert
        var okResult = Assert.IsType<OkObjectResult>(result.Result);
        var returnedInterview = Assert.IsType<InterviewDto>(okResult.Value);
        Assert.Equal(_testInterviewId, returnedInterview.Id);
    }

    [Fact]
    public async Task GetInterview_UnauthorizedAccess_ReturnsForbid()
    {
        // Arrange
        _mockInterviewService
            .Setup(s => s.CanUserAccessInterviewAsync(_testInterviewId, _testUserId, UserRole.HR))
            .ReturnsAsync(false);

        // Act
        var result = await _controller.GetInterview(_testInterviewId);

        // Assert
        Assert.IsType<ForbidResult>(result.Result);
    }

    [Fact]
    public async Task GetInterview_NotFound_ReturnsNotFound()
    {
        // Arrange
        _mockInterviewService
            .Setup(s => s.CanUserAccessInterviewAsync(_testInterviewId, _testUserId, UserRole.HR))
            .ReturnsAsync(true);

        _mockInterviewService
            .Setup(s => s.GetInterviewByIdAsync(_testInterviewId))
            .ReturnsAsync((InterviewDto?)null);

        // Act
        var result = await _controller.GetInterview(_testInterviewId);

        // Assert
        var notFoundResult = Assert.IsType<NotFoundObjectResult>(result.Result);
        var errorResponse = notFoundResult.Value;
        Assert.NotNull(errorResponse);
    }

    [Fact]
    public async Task UpdateInterview_ValidRequest_ReturnsUpdatedInterview()
    {
        // Arrange
        var updateDto = new UpdateInterviewDto
        {
            CandidateName = "Jane Doe",
            Status = InterviewStatus.Scheduled
        };

        var expectedInterview = new InterviewDto
        {
            Id = _testInterviewId,
            CandidateName = "Jane Doe",
            Status = InterviewStatus.Scheduled
        };

        _mockInterviewService
            .Setup(s => s.UpdateInterviewAsync(_testInterviewId, updateDto, _testUserId))
            .ReturnsAsync(expectedInterview);

        // Act
        var result = await _controller.UpdateInterview(_testInterviewId, updateDto);

        // Assert
        var okResult = Assert.IsType<OkObjectResult>(result.Result);
        var returnedInterview = Assert.IsType<InterviewDto>(okResult.Value);
        Assert.Equal("Jane Doe", returnedInterview.CandidateName);
    }

    [Fact]
    public async Task UpdateInterview_UnauthorizedAccess_ReturnsForbid()
    {
        // Arrange
        var updateDto = new UpdateInterviewDto { CandidateName = "Jane Doe" };

        _mockInterviewService
            .Setup(s => s.UpdateInterviewAsync(_testInterviewId, updateDto, _testUserId))
            .ThrowsAsync(new UnauthorizedAccessException("User not authorized"));

        // Act
        var result = await _controller.UpdateInterview(_testInterviewId, updateDto);

        // Assert
        Assert.IsType<ForbidResult>(result.Result);
    }

    [Fact]
    public async Task DeleteInterview_ValidRequest_ReturnsNoContent()
    {
        // Arrange
        _mockInterviewService
            .Setup(s => s.DeleteInterviewAsync(_testInterviewId, _testUserId))
            .ReturnsAsync(true);

        // Act
        var result = await _controller.DeleteInterview(_testInterviewId);

        // Assert
        Assert.IsType<NoContentResult>(result);
    }

    [Fact]
    public async Task DeleteInterview_NotFound_ReturnsNotFound()
    {
        // Arrange
        _mockInterviewService
            .Setup(s => s.DeleteInterviewAsync(_testInterviewId, _testUserId))
            .ReturnsAsync(false);

        // Act
        var result = await _controller.DeleteInterview(_testInterviewId);

        // Assert
        var notFoundResult = Assert.IsType<NotFoundObjectResult>(result);
        var errorResponse = notFoundResult.Value;
        Assert.NotNull(errorResponse);
    }

    [Fact]
    public async Task CancelInterview_ValidRequest_ReturnsOk()
    {
        // Arrange
        var cancelDto = new CancelInterviewDto { Reason = "Candidate unavailable" };

        _mockInterviewService
            .Setup(s => s.CancelInterviewAsync(_testInterviewId, _testUserId, cancelDto.Reason ?? ""))
            .ReturnsAsync(true);

        // Act
        var result = await _controller.CancelInterview(_testInterviewId, cancelDto);

        // Assert
        var okResult = Assert.IsType<OkObjectResult>(result);
        var response = okResult.Value;
        Assert.NotNull(response);
    }

    [Fact]
    public async Task GetInterviews_ValidFilter_ReturnsPagedResult()
    {
        // Arrange
        var filter = new InterviewFilterDto
        {
            Status = InterviewStatus.Scheduled,
            Page = 1,
            PageSize = 10
        };

        var interviews = new List<InterviewListDto>
        {
            new() { Id = _testInterviewId, CandidateName = "John Doe", Status = InterviewStatus.Scheduled }
        };

        _mockInterviewService
            .Setup(s => s.GetInterviewsAsync(It.IsAny<InterviewFilterDto>()))
            .ReturnsAsync((interviews, 1));

        // Act
        var result = await _controller.GetInterviews(filter);

        // Assert
        var okResult = Assert.IsType<OkObjectResult>(result.Result);
        var pagedResult = Assert.IsType<PagedResult<InterviewListDto>>(okResult.Value);
        Assert.Single(pagedResult.Items);
        Assert.Equal(1, pagedResult.TotalCount);
    }

    [Fact]
    public async Task GetInterviewsByHR_ValidRequest_ReturnsInterviews()
    {
        // Arrange
        var hrId = _testUserId;
        var interviews = new List<InterviewListDto>
        {
            new() { Id = _testInterviewId, CandidateName = "John Doe" }
        };

        _mockInterviewService
            .Setup(s => s.GetInterviewsByHRAsync(hrId, null))
            .ReturnsAsync(interviews);

        // Act
        var result = await _controller.GetInterviewsByHR(hrId);

        // Assert
        var okResult = Assert.IsType<OkObjectResult>(result.Result);
        var returnedInterviews = Assert.IsType<List<InterviewListDto>>(okResult.Value);
        Assert.Single(returnedInterviews);
    }

    [Fact]
    public async Task GetUpcomingInterviews_ValidRequest_ReturnsInterviews()
    {
        // Arrange
        var interviews = new List<InterviewListDto>
        {
            new() { Id = _testInterviewId, CandidateName = "John Doe", ScheduledAt = DateTime.UtcNow.AddDays(1) }
        };

        _mockInterviewService
            .Setup(s => s.GetUpcomingInterviewsAsync(_testUserId, UserRole.HR))
            .ReturnsAsync(interviews);

        // Act
        var result = await _controller.GetUpcomingInterviews();

        // Assert
        var okResult = Assert.IsType<OkObjectResult>(result.Result);
        var returnedInterviews = Assert.IsType<List<InterviewListDto>>(okResult.Value);
        Assert.Single(returnedInterviews);
    }

    [Fact]
    public async Task StartInterview_ValidRequest_ReturnsOk()
    {
        // Arrange
        // Setup interviewer role for this test
        var claims = new List<Claim>
        {
            new(ClaimTypes.NameIdentifier, _testUserId.ToString()),
            new(ClaimTypes.Role, UserRole.Interviewer.ToString())
        };
        var identity = new ClaimsIdentity(claims, "TestAuthType");
        var claimsPrincipal = new ClaimsPrincipal(identity);
        _controller.ControllerContext.HttpContext.User = claimsPrincipal;

        _mockInterviewService
            .Setup(s => s.StartInterviewAsync(_testInterviewId, _testUserId))
            .ReturnsAsync(true);

        // Act
        var result = await _controller.StartInterview(_testInterviewId);

        // Assert
        var okResult = Assert.IsType<OkObjectResult>(result);
        var response = okResult.Value;
        Assert.NotNull(response);
    }

    [Fact]
    public async Task CompleteInterview_ValidRequest_ReturnsOk()
    {
        // Arrange
        // Setup interviewer role for this test
        var claims = new List<Claim>
        {
            new(ClaimTypes.NameIdentifier, _testUserId.ToString()),
            new(ClaimTypes.Role, UserRole.Interviewer.ToString())
        };
        var identity = new ClaimsIdentity(claims, "TestAuthType");
        var claimsPrincipal = new ClaimsPrincipal(identity);
        _controller.ControllerContext.HttpContext.User = claimsPrincipal;

        _mockInterviewService
            .Setup(s => s.CompleteInterviewAsync(_testInterviewId, _testUserId))
            .ReturnsAsync(true);

        // Act
        var result = await _controller.CompleteInterview(_testInterviewId);

        // Assert
        var okResult = Assert.IsType<OkObjectResult>(result);
        var response = okResult.Value;
        Assert.NotNull(response);
    }

    [Fact]
    public async Task UpdateInterviewStatus_ValidRequest_ReturnsOk()
    {
        // Arrange
        var statusDto = new UpdateInterviewStatusDto { Status = InterviewStatus.Completed };

        _mockInterviewService
            .Setup(s => s.UpdateInterviewStatusAsync(_testInterviewId, statusDto.Status, _testUserId))
            .ReturnsAsync(true);

        // Act
        var result = await _controller.UpdateInterviewStatus(_testInterviewId, statusDto);

        // Assert
        var okResult = Assert.IsType<OkObjectResult>(result);
        var response = okResult.Value;
        Assert.NotNull(response);
    }

    [Fact]
    public async Task UpdateCandidateData_ValidRequest_ReturnsOk()
    {
        // Arrange
        var candidateDto = new UpdateCandidateDataDto
        {
            CandidateName = "Jane Smith",
            CandidateEmail = "jane.smith@example.com"
        };

        _mockInterviewService
            .Setup(s => s.UpdateCandidateDataAsync(_testInterviewId, candidateDto.CandidateName, candidateDto.CandidateEmail, _testUserId))
            .ReturnsAsync(true);

        // Act
        var result = await _controller.UpdateCandidateData(_testInterviewId, candidateDto);

        // Assert
        var okResult = Assert.IsType<OkObjectResult>(result);
        var response = okResult.Value;
        Assert.NotNull(response);
    }

    [Fact]
    public async Task GetMeetingLink_ValidRequest_ReturnsMeetingLink()
    {
        // Arrange
        var expectedLink = "https://interview.app/meeting/12345678";

        _mockInterviewService
            .Setup(s => s.GetMeetingLinkAsync(_testInterviewId, _testUserId))
            .ReturnsAsync(expectedLink);

        // Act
        var result = await _controller.GetMeetingLink(_testInterviewId);

        // Assert
        var okResult = Assert.IsType<OkObjectResult>(result.Result);
        var response = okResult.Value;
        Assert.NotNull(response);
    }

    [Fact]
    public async Task SendNotification_ValidRequest_ReturnsOk()
    {
        // Arrange
        var notificationDto = new SendNotificationDto { NotificationType = "interview_scheduled" };

        _mockInterviewService
            .Setup(s => s.SendInterviewNotificationAsync(_testInterviewId, notificationDto.NotificationType))
            .Returns(Task.CompletedTask);

        // Act
        var result = await _controller.SendNotification(_testInterviewId, notificationDto);

        // Assert
        var okResult = Assert.IsType<OkObjectResult>(result);
        var response = okResult.Value;
        Assert.NotNull(response);
    }

    [Fact]
    public async Task SendReminder_ValidRequest_ReturnsOk()
    {
        // Arrange
        _mockInterviewService
            .Setup(s => s.SendInterviewReminderAsync(_testInterviewId))
            .Returns(Task.CompletedTask);

        // Act
        var result = await _controller.SendReminder(_testInterviewId);

        // Assert
        var okResult = Assert.IsType<OkObjectResult>(result);
        var response = okResult.Value;
        Assert.NotNull(response);
    }
}