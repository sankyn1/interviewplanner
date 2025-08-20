using InterviewApp.Core.DTOs;
using InterviewApp.Core.Entities;
using InterviewApp.Core.Interfaces;
using System.Text;
using System.Text.Json;

namespace InterviewApp.Infrastructure.Services.AIProviders;

public class OpenAIProvider : IAIProvider
{
    private readonly HttpClient _httpClient;
    private Dictionary<string, object> _configuration = new();
    private string? _apiKey;

    public string ProviderName => "OpenAI";

    public bool IsAvailable => !string.IsNullOrEmpty(_apiKey);

    public OpenAIProvider(HttpClient httpClient)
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
            _httpClient.DefaultRequestHeaders.Add("Authorization", $"Bearer {_apiKey}");
        }
    }

    public async Task<AIProviderResponse<List<GeneratedQuestion>>> GenerateQuestionsAsync(QuestionGenerationRequest request)
    {
        if (string.IsNullOrEmpty(_apiKey))
        {
            return new AIProviderResponse<List<GeneratedQuestion>>
            {
                Success = false,
                ErrorMessage = "OpenAI API key not configured",
                Provider = ProviderName
            };
        }

        try
        {
            var prompt = BuildQuestionGenerationPrompt(request);
            var response = await SendOpenAIRequest(prompt, 2000);
            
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
                ErrorMessage = "OpenAI API key not configured",
                Provider = ProviderName
            };
        }

        try
        {
            var prompt = BuildFollowUpPrompt(context);
            var response = await SendOpenAIRequest(prompt, 1500);
            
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
                ErrorMessage = "OpenAI API key not configured",
                Provider = ProviderName
            };
        }

        try
        {
            var prompt = BuildAssessmentPrompt(transcription, context);
            var response = await SendOpenAIRequest(prompt, 3000);
            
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
            testClient.DefaultRequestHeaders.Add("Authorization", $"Bearer {apiKey}");

            var requestBody = new
            {
                model = "gpt-3.5-turbo",
                messages = new[]
                {
                    new { role = "user", content = "Test" }
                },
                max_tokens = 5
            };

            var json = JsonSerializer.Serialize(requestBody);
            var content = new StringContent(json, Encoding.UTF8, "application/json");

            var response = await testClient.PostAsync("https://api.openai.com/v1/chat/completions", content);
            return response.IsSuccessStatusCode;
        }
        catch
        {
            return false;
        }
    }

    private string GetModel()
    {
        if (_configuration.TryGetValue("Model", out var model) && model is string modelStr)
        {
            return modelStr;
        }
        return "gpt-3.5-turbo";
    }

    private async Task<OpenAIResponse> SendOpenAIRequest(string prompt, int maxTokens)
    {
        try
        {
            var requestBody = new
            {
                model = GetModel(),
                messages = new[]
                {
                    new { role = "system", content = "You are an expert technical interviewer. Generate relevant responses based on the provided context. Return your response as valid JSON." },
                    new { role = "user", content = prompt }
                },
                max_tokens = maxTokens,
                temperature = 0.7
            };

            var json = JsonSerializer.Serialize(requestBody);
            var content = new StringContent(json, Encoding.UTF8, "application/json");

            var response = await _httpClient.PostAsync("https://api.openai.com/v1/chat/completions", content);
            var responseContent = await response.Content.ReadAsStringAsync();

            if (!response.IsSuccessStatusCode)
            {
                return new OpenAIResponse
                {
                    Success = false,
                    ErrorMessage = $"OpenAI API error: {response.StatusCode} - {responseContent}"
                };
            }

            var openAIResponse = JsonSerializer.Deserialize<OpenAIApiResponse>(responseContent, new JsonSerializerOptions
            {
                PropertyNameCaseInsensitive = true
            });

            if (openAIResponse?.Choices?.FirstOrDefault()?.Message?.Content == null)
            {
                return new OpenAIResponse
                {
                    Success = false,
                    ErrorMessage = "Invalid response format from OpenAI API"
                };
            }

            return new OpenAIResponse
            {
                Success = true,
                Content = openAIResponse.Choices.First().Message.Content,
                TokensUsed = openAIResponse.Usage?.TotalTokens ?? 0
            };
        }
        catch (Exception ex)
        {
            return new OpenAIResponse
            {
                Success = false,
                ErrorMessage = ex.Message
            };
        }
    }

    private decimal CalculateCost(int tokens)
    {
        // GPT-3.5-turbo pricing: $0.0015 per 1K tokens (input) + $0.002 per 1K tokens (output)
        // Simplified calculation assuming 50/50 split
        return (decimal)(tokens * 0.00175 / 1000);
    }

    private string BuildQuestionGenerationPrompt(QuestionGenerationRequest request)
    {
        return $@"
Generate {request.MaxQuestions} technical interview questions for a {request.ExperienceLevel} level candidate.

Technologies: {string.Join(", ", request.Technologies)}
Difficulty: {request.Difficulty}
Language: {request.Language}

Candidate Resume Summary: {request.CandidateResume}
Job Context: {request.JobContext}

Return a JSON array with this structure:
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

Focus on practical, real-world scenarios and ensure questions are appropriate for the experience level.";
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

Return a JSON array with the same structure as before. Focus on:
1. Clarifying technical details
2. Exploring deeper understanding
3. Practical application scenarios";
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

Return a JSON object with this structure:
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

Provide specific examples from the transcription to support your assessment.";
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
            // Log error and return empty list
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
            // Log error and return default assessment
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

    private class OpenAIResponse
    {
        public bool Success { get; set; }
        public string Content { get; set; } = string.Empty;
        public string ErrorMessage { get; set; } = string.Empty;
        public int TokensUsed { get; set; }
    }

    private class OpenAIApiResponse
    {
        public List<OpenAIChoice> Choices { get; set; } = new();
        public OpenAIUsage? Usage { get; set; }
    }

    private class OpenAIChoice
    {
        public OpenAIMessage Message { get; set; } = new();
    }

    private class OpenAIMessage
    {
        public string Content { get; set; } = string.Empty;
    }

    private class OpenAIUsage
    {
        public int TotalTokens { get; set; }
    }
}