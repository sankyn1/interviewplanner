using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.AspNetCore.SignalR.Client;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;
using InterviewApp.Core.DTOs;
using InterviewApp.Core.Entities;
using InterviewApp.Infrastructure.Data;
using Microsoft.EntityFrameworkCore;
using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using Microsoft.IdentityModel.Tokens;
using System.Text;

namespace InterviewApp.Tests.Integration;

public class SignalRIntegrationTests : IClassFixture<WebApplicationFactory<Program>>, IDisposable
{
    private readonly WebApplicationFactory<Program> _factory;
    private readonly HttpClient _httpClient;
    private HubConnection? _hubConnection;
    private readonly string _testInterviewId = Guid.NewGuid().ToString();
    private readonly string _testUserId = Guid.NewGuid().ToString();

    public SignalRIntegrationTests(WebApplicationFactory<Program> factory)
    {
        _factory = factory.WithWebHostBuilder(builder =>
        {
            builder.UseEnvironment("Testing");
            builder.ConfigureServices(services =>
            {
                // Remove the existing DbContext registration
                var descriptor = services.SingleOrDefault(d => d.ServiceType == typeof(DbContextOptions<ApplicationDbContext>));
                if (descriptor != null)
                {
                    services.Remove(descriptor);
                }

                // Add in-memory database for testing
                services.AddDbContext<ApplicationDbContext>(options =>
                {
                    options.UseInMemoryDatabase("TestDb_SignalR");
                });
            });
        });

        _httpClient = _factory.CreateClient();
    }

    [Fact]
    public async Task InterviewHub_CanConnectWithValidToken()
    {
        // Arrange
        var token = GenerateTestJwtToken();
        
        // Act & Assert
        _hubConnection = new HubConnectionBuilder()
            .WithUrl($"{_httpClient.BaseAddress}hubs/interview", options =>
            {
                options.AccessTokenProvider = () => Task.FromResult(token);
            })
            .Build();

        await _hubConnection.StartAsync();
        
        Assert.Equal(HubConnectionState.Connected, _hubConnection.State);
    }

    [Fact]
    public async Task InterviewHub_JoinInterview_SendsParticipantJoinedEvent()
    {
        // Arrange
        var token = GenerateTestJwtToken();
        var participantJoinedReceived = false;
        var receivedData = new Dictionary<string, object>();

        _hubConnection = new HubConnectionBuilder()
            .WithUrl($"{_httpClient.BaseAddress}hubs/interview", options =>
            {
                options.AccessTokenProvider = () => Task.FromResult(token);
            })
            .Build();

        _hubConnection.On<object>("ParticipantJoined", (data) =>
        {
            participantJoinedReceived = true;
            receivedData = System.Text.Json.JsonSerializer.Deserialize<Dictionary<string, object>>(data.ToString()!)!;
        });

        await _hubConnection.StartAsync();

        // Act
        await _hubConnection.InvokeAsync("JoinInterview", _testInterviewId, "interviewer");

        // Wait for the event
        await Task.Delay(1000);

        // Assert
        Assert.True(participantJoinedReceived);
    }

    [Fact]
    public async Task InterviewHub_SendMessage_BroadcastsToGroup()
    {
        // Arrange
        var token = GenerateTestJwtToken();
        var messageReceived = false;
        var receivedMessage = "";

        _hubConnection = new HubConnectionBuilder()
            .WithUrl($"{_httpClient.BaseAddress}hubs/interview", options =>
            {
                options.AccessTokenProvider = () => Task.FromResult(token);
            })
            .Build();

        _hubConnection.On<object>("ReceiveMessage", (data) =>
        {
            messageReceived = true;
            var messageData = System.Text.Json.JsonSerializer.Deserialize<Dictionary<string, object>>(data.ToString()!)!;
            receivedMessage = messageData["Message"].ToString()!;
        });

        await _hubConnection.StartAsync();
        await _hubConnection.InvokeAsync("JoinInterview", _testInterviewId, "interviewer");

        // Act
        await _hubConnection.InvokeAsync("SendMessage", _testInterviewId, "Test message", "chat");

        // Wait for the message
        await Task.Delay(1000);

        // Assert
        Assert.True(messageReceived);
        Assert.Equal("Test message", receivedMessage);
    }

    [Fact]
    public async Task InterviewHub_UpdateTranscription_SendsTranscriptionUpdate()
    {
        // Arrange
        var token = GenerateTestJwtToken();
        var transcriptionReceived = false;
        var receivedTranscription = "";

        _hubConnection = new HubConnectionBuilder()
            .WithUrl($"{_httpClient.BaseAddress}hubs/interview", options =>
            {
                options.AccessTokenProvider = () => Task.FromResult(token);
            })
            .Build();

        _hubConnection.On<object>("TranscriptionUpdate", (data) =>
        {
            transcriptionReceived = true;
            var transcriptionData = System.Text.Json.JsonSerializer.Deserialize<Dictionary<string, object>>(data.ToString()!)!;
            receivedTranscription = transcriptionData["TranscriptionChunk"].ToString()!;
        });

        await _hubConnection.StartAsync();
        await _hubConnection.InvokeAsync("JoinInterview", _testInterviewId, "interviewer");

        // Act
        await _hubConnection.InvokeAsync("UpdateTranscription", _testInterviewId, "Hello, this is a test transcription", true);

        // Wait for the update
        await Task.Delay(1000);

        // Assert
        Assert.True(transcriptionReceived);
        Assert.Equal("Hello, this is a test transcription", receivedTranscription);
    }

    [Fact]
    public async Task InterviewHub_BroadcastAIQuestions_SendsAIQuestionsGenerated()
    {
        // Arrange
        var token = GenerateTestJwtToken();
        var questionsReceived = false;
        var receivedQuestions = new object();

        _hubConnection = new HubConnectionBuilder()
            .WithUrl($"{_httpClient.BaseAddress}hubs/interview", options =>
            {
                options.AccessTokenProvider = () => Task.FromResult(token);
            })
            .Build();

        _hubConnection.On<object>("AIQuestionsGenerated", (data) =>
        {
            questionsReceived = true;
            receivedQuestions = data;
        });

        await _hubConnection.StartAsync();
        await _hubConnection.InvokeAsync("JoinInterview", _testInterviewId, "interviewer");

        var testQuestions = new[]
        {
            new { QuestionText = "What is dependency injection?", Technology = "C#", Difficulty = "Mid" },
            new { QuestionText = "Explain SOLID principles", Technology = "General", Difficulty = "Senior" }
        };

        // Act
        await _hubConnection.InvokeAsync("BroadcastAIQuestions", _testInterviewId, testQuestions, "Technical interview context");

        // Wait for the broadcast
        await Task.Delay(1000);

        // Assert
        Assert.True(questionsReceived);
        Assert.NotNull(receivedQuestions);
    }

    [Fact]
    public async Task InterviewHub_UpdateRecordingStatus_SendsRecordingStatusUpdate()
    {
        // Arrange
        var token = GenerateTestJwtToken();
        var recordingStatusReceived = false;
        var isRecording = false;

        _hubConnection = new HubConnectionBuilder()
            .WithUrl($"{_httpClient.BaseAddress}hubs/interview", options =>
            {
                options.AccessTokenProvider = () => Task.FromResult(token);
            })
            .Build();

        _hubConnection.On<object>("RecordingStatusUpdate", (data) =>
        {
            recordingStatusReceived = true;
            var statusData = System.Text.Json.JsonSerializer.Deserialize<Dictionary<string, object>>(data.ToString()!)!;
            isRecording = bool.Parse(statusData["IsRecording"].ToString()!);
        });

        await _hubConnection.StartAsync();
        await _hubConnection.InvokeAsync("JoinInterview", _testInterviewId, "interviewer");

        // Act
        await _hubConnection.InvokeAsync("UpdateRecordingStatus", _testInterviewId, true, "Recording started");

        // Wait for the update
        await Task.Delay(1000);

        // Assert
        Assert.True(recordingStatusReceived);
        Assert.True(isRecording);
    }

    [Fact]
    public async Task InterviewHub_UpdateInterviewStatus_SendsInterviewStatusUpdate()
    {
        // Arrange
        var token = GenerateTestJwtToken();
        var statusUpdateReceived = false;
        var receivedStatus = "";

        _hubConnection = new HubConnectionBuilder()
            .WithUrl($"{_httpClient.BaseAddress}hubs/interview", options =>
            {
                options.AccessTokenProvider = () => Task.FromResult(token);
            })
            .Build();

        _hubConnection.On<object>("InterviewStatusUpdate", (data) =>
        {
            statusUpdateReceived = true;
            var statusData = System.Text.Json.JsonSerializer.Deserialize<Dictionary<string, object>>(data.ToString()!)!;
            receivedStatus = statusData["Status"].ToString()!;
        });

        await _hubConnection.StartAsync();
        await _hubConnection.InvokeAsync("JoinInterview", _testInterviewId, "interviewer");

        // Act
        await _hubConnection.InvokeAsync("UpdateInterviewStatus", _testInterviewId, "InProgress", "Interview has started");

        // Wait for the update
        await Task.Delay(1000);

        // Assert
        Assert.True(statusUpdateReceived);
        Assert.Equal("InProgress", receivedStatus);
    }

    [Fact]
    public async Task InterviewHub_LeaveInterview_SendsParticipantLeftEvent()
    {
        // Arrange
        var token = GenerateTestJwtToken();
        var participantLeftReceived = false;

        _hubConnection = new HubConnectionBuilder()
            .WithUrl($"{_httpClient.BaseAddress}hubs/interview", options =>
            {
                options.AccessTokenProvider = () => Task.FromResult(token);
            })
            .Build();

        _hubConnection.On<object>("ParticipantLeft", (data) =>
        {
            participantLeftReceived = true;
        });

        await _hubConnection.StartAsync();
        await _hubConnection.InvokeAsync("JoinInterview", _testInterviewId, "interviewer");

        // Act
        await _hubConnection.InvokeAsync("LeaveInterview", _testInterviewId);

        // Wait for the event
        await Task.Delay(1000);

        // Assert
        Assert.True(participantLeftReceived);
    }

    [Fact]
    public async Task InterviewHub_SendWebRTCSignal_BroadcastsSignal()
    {
        // Arrange
        var token = GenerateTestJwtToken();
        var signalReceived = false;
        var receivedSignalType = "";

        _hubConnection = new HubConnectionBuilder()
            .WithUrl($"{_httpClient.BaseAddress}hubs/interview", options =>
            {
                options.AccessTokenProvider = () => Task.FromResult(token);
            })
            .Build();

        _hubConnection.On<object>("WebRTCSignal", (data) =>
        {
            signalReceived = true;
            var signalData = System.Text.Json.JsonSerializer.Deserialize<Dictionary<string, object>>(data.ToString()!)!;
            var signal = System.Text.Json.JsonSerializer.Deserialize<Dictionary<string, object>>(signalData["Signal"].ToString()!)!;
            receivedSignalType = signal["type"].ToString()!;
        });

        await _hubConnection.StartAsync();
        await _hubConnection.InvokeAsync("JoinInterview", _testInterviewId, "interviewer");

        var webRTCSignal = new { type = "offer", sdp = "test-sdp-data" };

        // Act
        await _hubConnection.InvokeAsync("SendWebRTCSignal", _testInterviewId, webRTCSignal);

        // Wait for the signal
        await Task.Delay(1000);

        // Assert
        Assert.True(signalReceived);
        Assert.Equal("offer", receivedSignalType);
    }

    private string GenerateTestJwtToken()
    {
        var tokenHandler = new JwtSecurityTokenHandler();
        var key = Encoding.ASCII.GetBytes("test-secret-key-that-is-long-enough-for-hmac-sha256");
        var tokenDescriptor = new SecurityTokenDescriptor
        {
            Subject = new ClaimsIdentity(new[]
            {
                new Claim(ClaimTypes.NameIdentifier, _testUserId),
                new Claim(ClaimTypes.Name, "Test User"),
                new Claim(ClaimTypes.Role, "Interviewer")
            }),
            Expires = DateTime.UtcNow.AddHours(1),
            SigningCredentials = new SigningCredentials(new SymmetricSecurityKey(key), SecurityAlgorithms.HmacSha256Signature),
            Issuer = "TestIssuer",
            Audience = "TestAudience"
        };
        var token = tokenHandler.CreateToken(tokenDescriptor);
        return tokenHandler.WriteToken(token);
    }

    public void Dispose()
    {
        _hubConnection?.DisposeAsync().AsTask().Wait();
        _httpClient?.Dispose();
    }
}