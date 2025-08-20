using InterviewApp.Core.DTOs;
using InterviewApp.Core.Entities;
using InterviewApp.Core.Interfaces;
using System.Text;
using System.Text.Json;

namespace InterviewApp.Infrastructure.Services.AIProviders;

public class ClaudeProvider : IAIProvider
{
    private readonly HttpClient _httpClient;
    private Dictionary<string, object> _configuration = new();
    private string? _apiKey;

    public string ProviderName => "Claude";

    public bool IsAvailable => !string.IsNullOrEmpty(_apiKey);

    public ClaudeProvider(HttpClient httpClient)
    {
        _httpClient = httpClient;
    }

    public void Initialize(Dictionary<string, object> configuration)
    {
        _configuration = configuration;
        
        if (configuration.TryGetValue("ApiKey", out var apiKey) && apiKey is string key)
        {
            _apiKey = key;
            _httpClient.DefaultRequestHeaders.Clear();
            _httpClient.DefaultRequestHeaders.Add("x-api-key", _apiKey);
            _httpClient.DefaultRequestHeaders.Add("anthropic-version", "2023-06-01");
        }
    }

    public async Task<AIProviderResponse<List<GeneratedQuestion>>> GenerateQuestionsAsync(QuestionGenerationRequest request)
    {
        if (string.IsNullOrEmpty(_apiKey))
        {
            return new AIProviderResponse<List<GeneratedQuestion>>
            {
                Success = false,
                ErrorMessage = "Claude API key not configured",
                Provider = ProviderName
            };
        }

        try
        {
            var prompt = BuildQuestionGenerationPrompt(request);
            var response = await SendClaudeRequest(prompt, 2000);
            
            if (!response.Success)
            {
                return new AIProviderResponse<List<GeneratedQuestion>>
                {
                    Success = false,
                    ErrorMessage = response.ErrorMessage,
                    Provider = ProviderName
                };
            }

            var questions = ParseQuestionsFromResponse(response.Content);
            
            return new AIProviderResponse<List<GeneratedQuestion>>
            {
                Success = true,
                Data = questions,
                TokensUsed = response.TokensUsed,
                EstimatedCost = CalculateCost(response.TokensUsed),
                Provider = ProviderName
            };
        }
        catch (Exception ex)
        {
            return new AIProviderResponse<List<GeneratedQuestion>>
            {
                Success = false,
                ErrorMessage = ex.Message,
                Provider = ProviderName
            };
        }
    }

    public async Task<AIProviderResponse<List<GeneratedQuestion>>> GenerateFollowUpQuestionsAsync(InterviewContext context)
    {
        if (string.IsNullOrEmpty(_apiKey))
        {
            return new AIProviderResponse<List<GeneratedQuestion>>
            {
                Success = false,
                ErrorMessage = "Claude API key not configured",
                Provider = ProviderName
            };
        }

        try
        {
            var prompt = BuildFollowUpPrompt(context);
            var response = await SendClaudeRequest(prompt, 1500);
            
            if (!response.Success)
            {
                return new AIProviderResponse<List<GeneratedQuestion>>
                {
                    Success = false,
                    ErrorMessage = response.ErrorMessage,
                    Provider = ProviderName
                };
            }

            var questions = ParseQuestionsFromResponse(response.Content);
            
            return new AIProviderResponse<List<GeneratedQuestion>>
            {
                Success = true,
                Data = questions,
                TokensUsed = response.TokensUsed,
                EstimatedCost = CalculateCost(response.TokensUsed),
                Provider = ProviderName
            };
        }
        catch (Exception ex)
        {
            return new AIProviderResponse<List<GeneratedQuestion>>
            {
                Success = false,
                ErrorMessage = ex.Message,
                Provider = ProviderName
            };
        }
    }

    public async Task<AIProviderResponse<AIAssessment>> AssessCandidateAsync(string transcription, AssessmentContext context)
    {
        if (string.IsNullOrEmpty(_apiKey))
        {
            return new AIProviderResponse<AIAssessment>
            {
                Success = false,
                ErrorMessage = "Claude API key not configured",
                Provider = ProviderName
            };
        }

        try
        {
            var prompt = BuildAssessmentPrompt(transcription, context);
            var response = await SendClaudeRequest(prompt, 3000);
            
            if (!response.Success)
            {
                return new AIProviderResponse<AIAssessment>
                {
                    Success = false,
                    ErrorMessage = response.ErrorMessage,
                    Provider = ProviderName
                };
            }

            var assessment = ParseAssessmentFromResponse(response.Content);
            
            return new AIProviderResponse<AIAssessment>
            {
                Success = true,
                Data = assessment,
                TokensUsed = response.TokensUsed,
                EstimatedCost = CalculateCost(response.TokensUsed),
                Provider = ProviderName
            };
        }
        catch (Exception ex)
        {
            return new AIProviderResponse<AIAssessment>
            {
                Success = false,
                ErrorMessage = ex.Message,
                Provider = ProviderName
            };
        }
    }

    public async Task<bool> ValidateApiKeyAsync(string apiKey)
    {
        try
        {
            var testClient = new HttpClient();
            testClient.DefaultRequestHeaders.Add("x-api-key", apiKey);
            testClient.DefaultRequestHeaders.Add("anthropic-version", "2023-06-01");

            var requestBody = new
            {
                model = GetModel(),
                max_tokens = 5,
                messages = new[]
                {
                    new { role = "user", content = "Test" }
                }
            };

            var json = JsonSerializer.Serialize(requestBody);
            var content = new StringContent(json, Encoding.UTF8, "application/json");

            var response = await testClient.PostAsync("https://api.anthropic.com/v1/messages", content);
            return response.IsSuccessStatusCode;
        }
        catch
        {
            return false;
        }
    }

    private async Task<ClaudeResponse> SendClaudeRequest(string prompt, int maxTokens)
    {
        try
        {
            var requestBody = new
            {
                model = GetModel(),
                max_tokens = maxTokens,
                messages = new[]
                {
                    new { role = "user", content = prompt }
                }
            };

            var json = JsonSerializer.Serialize(requestBody);
            var content = new StringContent(json, Encoding.UTF8, "application/json");

            var response = await _httpClient.PostAsync("https://api.anthropic.com/v1/messages", content);
            var responseContent = await response.Content.ReadAsStringAsync();

            if (!response.IsSuccessStatusCode)
            {
                return new ClaudeResponse
                {
                    Success = false,
                    ErrorMessage = $"Claude API error: {response.StatusCode} - {responseContent}"
                };
            }

            var claudeResponse = JsonSerializer.Deserialize<ClaudeApiResponse>(responseContent, new JsonSerializerOptions
            {
                PropertyNameCaseInsensitive = true
            });

            if (claudeResponse?.Content?.FirstOrDefault()?.Text == null)
            {
                return new ClaudeResponse
                {
                    Success = false,
                    ErrorMessage = "Invalid response format from Claude API"
                };
            }

            return new ClaudeResponse
            {
                Success = true,
                Content = claudeResponse.Content.First().Text,
                TokensUsed = claudeResponse.Usage?.InputTokens + claudeResponse.Usage?.OutputTokens ?? 0
            };
        }
        catch (Exception ex)
        {
            return new ClaudeResponse
            {
                Success = false,
                ErrorMessage = ex.Message
            };
        }
    }

    private string GetModel()
    {
        if (_configuration.TryGetValue("Model", out var model) && model is string modelStr)
        {
            return modelStr;
        }
        return "claude-3-haiku-20240307";
    }

    private decimal CalculateCost(int tokens)
    {
        // Claude pricing varies by model, using Haiku pricing as default
        // Input: $0.25 per 1M tokens, Output: $1.25 per 1M tokens
        // Simplified calculation assuming 50/50 split
        return (decimal)(tokens * 0.75 / 1000000);
    }

    private string BuildQuestionGenerationPrompt(QuestionGenerationRequest request)
    {
        return $@"
You are an expert technical interviewer. Generate {request.MaxQuestions} technical interview questions for a {request.ExperienceLevel} level candidate.

Technologies: {string.Join(", ", request.Technologies)}
Difficulty: {request.Difficulty}
Language: {request.Language}

Candidate Resume Summary: {request.CandidateResume}
Job Context: {request.JobContext}

Return ONLY a valid JSON array with this exact structure:
[
  {{
    ""questionText"": ""The interview question"",
    ""technology"": ""Primary technology"",
    ""difficulty"": ""Easy|Medium|Hard"",
    ""type"": ""Technical|Behavioral|Coding"",
    ""sampleAnswer"": ""Expected answer or approach"",
    ""keywords"": [""keyword1"", ""keyword2""],
    ""context"": ""Additional context or hints""
  }}
]

Focus on practical, real-world scenarios and ensure questions are appropriate for the experience level. Do not include any text before or after the JSON array.";
    }

    private string BuildFollowUpPrompt(InterviewContext context)
    {
        return $@"
Based on the candidate's response, generate 2-3 relevant follow-up questions.

Current Question: {context.CurrentQuestion}
Candidate Response: {context.CandidateResponse}
Technologies: {string.Join(", ", context.Technologies)}
Experience Level: {context.ExperienceLevel}

Conversation History: {context.ConversationHistory}

Return ONLY a valid JSON array with the same structure as before. Focus on:
1. Clarifying technical details
2. Exploring deeper understanding
3. Practical application scenarios

Do not include any text before or after the JSON array.";
    }

    private string BuildAssessmentPrompt(string transcription, AssessmentContext context)
    {
        return $@"
Analyze this interview transcription and provide a comprehensive assessment.

Technologies Assessed: {string.Join(", ", context.Technologies)}
Experience Level: {context.ExperienceLevel}
Job Description: {context.JobDescription}

Questions Asked: {JsonSerializer.Serialize(context.QuestionsAsked.Select(q => q.QuestionText))}

Interview Transcription:
{transcription}

Return ONLY a valid JSON object with this exact structure:
{{
  ""technicalScore"": 1-10,
  ""communicationScore"": 1-10,
  ""problemSolvingScore"": 1-10,
  ""overallScore"": 1-10,
  ""technicalFeedback"": ""Detailed technical assessment"",
  ""communicationFeedback"": ""Communication skills assessment"",
  ""strengthsIdentified"": ""Key strengths observed"",
  ""areasForImprovement"": ""Areas needing improvement"",
  ""overallRecommendation"": ""Hire|No Hire|Maybe with specific conditions"",
  ""technologyScores"": {{""tech1"": score, ""tech2"": score}},
  ""redFlags"": [""concern1"", ""concern2""],
  ""positiveHighlights"": [""strength1"", ""strength2""]
}}

Provide specific examples from the transcription to support your assessment. Do not include any text before or after the JSON object.";
    }

    private List<GeneratedQuestion> ParseQuestionsFromResponse(string response)
    {
        try
        {
            // Clean the response to extract JSON
            var jsonStart = response.IndexOf('[');
            var jsonEnd = response.LastIndexOf(']');
            
            if (jsonStart >= 0 && jsonEnd > jsonStart)
            {
                var jsonContent = response.Substring(jsonStart, jsonEnd - jsonStart + 1);
                var questions = JsonSerializer.Deserialize<List<GeneratedQuestion>>(jsonContent, new JsonSerializerOptions
                {
                    PropertyNameCaseInsensitive = true
                });
                
                return questions ?? new List<GeneratedQuestion>();
            }
        }
        catch (Exception ex)
        {
            Console.WriteLine($"Error parsing questions: {ex.Message}");
        }

        return new List<GeneratedQuestion>();
    }

    private AIAssessment ParseAssessmentFromResponse(string response)
    {
        try
        {
            // Clean the response to extract JSON
            var jsonStart = response.IndexOf('{');
            var jsonEnd = response.LastIndexOf('}');
            
            if (jsonStart >= 0 && jsonEnd > jsonStart)
            {
                var jsonContent = response.Substring(jsonStart, jsonEnd - jsonStart + 1);
                var assessment = JsonSerializer.Deserialize<AIAssessment>(jsonContent, new JsonSerializerOptions
                {
                    PropertyNameCaseInsensitive = true
                });
                
                return assessment ?? new AIAssessment();
            }
        }
        catch (Exception ex)
        {
            Console.WriteLine($"Error parsing assessment: {ex.Message}");
        }

        return new AIAssessment
        {
            TechnicalScore = 5,
            CommunicationScore = 5,
            ProblemSolvingScore = 5,

            TechnicalFeedback = "Unable to parse AI assessment",
            CommunicationFeedback = "Unable to parse AI assessment",
            OverallAssessment = "Manual review required"
        };
    }

    private class ClaudeResponse
    {
        public bool Success { get; set; }
        public string Content { get; set; } = string.Empty;
        public string ErrorMessage { get; set; } = string.Empty;
        public int TokensUsed { get; set; }
    }

    private class ClaudeApiResponse
    {
        public List<ClaudeContent> Content { get; set; } = new();
        public ClaudeUsage? Usage { get; set; }
    }

    private class ClaudeContent
    {
        public string Text { get; set; } = string.Empty;
    }

    private class ClaudeUsage
    {
        public int InputTokens { get; set; }
        public int OutputTokens { get; set; }
    }
}