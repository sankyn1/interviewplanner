using InterviewApp.Core.DTOs;
using InterviewApp.Core.Entities;
using InterviewApp.Core.Interfaces;
using System.Text;
using System.Text.Json;

namespace InterviewApp.Infrastructure.Services.AIProviders;

public class OllamaProvider : IAIProvider
{
    private readonly HttpClient _httpClient;
    private Dictionary<string, object> _configuration = new();
    private string _baseUrl = "http://localhost:11434";

    public string ProviderName => "Ollama";

    public bool IsAvailable => !string.IsNullOrEmpty(_baseUrl);

    public OllamaProvider(HttpClient httpClient)
    {
        _httpClient = httpClient;
    }

    public void Initialize(Dictionary<string, object> configuration)
    {
        _configuration = configuration;
        
        if (configuration.TryGetValue("BaseUrl", out var baseUrl) && baseUrl is string url)
        {
            _baseUrl = url;
        }
    }

    public async Task<AIProviderResponse<List<GeneratedQuestion>>> GenerateQuestionsAsync(QuestionGenerationRequest request)
    {
        try
        {
            var prompt = BuildQuestionGenerationPrompt(request);
            var response = await SendOllamaRequest(prompt);
            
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
                EstimatedCost = 0, // Ollama is free/local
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
        try
        {
            var prompt = BuildFollowUpPrompt(context);
            var response = await SendOllamaRequest(prompt);
            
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
                EstimatedCost = 0, // Ollama is free/local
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
        try
        {
            var prompt = BuildAssessmentPrompt(transcription, context);
            var response = await SendOllamaRequest(prompt);
            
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
                EstimatedCost = 0, // Ollama is free/local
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
        // Ollama doesn't use API keys, validate by checking if service is available
        try
        {
            var response = await _httpClient.GetAsync($"{_baseUrl}/api/tags");
            return response.IsSuccessStatusCode;
        }
        catch
        {
            return false;
        }
    }

    private async Task<OllamaResponse> SendOllamaRequest(string prompt)
    {
        try
        {
            var model = GetModel();
            var url = $"{_baseUrl}/api/generate";
            
            var requestBody = new
            {
                model = model,
                prompt = prompt,
                stream = false,
                options = new
                {
                    temperature = 0.7,
                    num_predict = 2048
                }
            };

            var json = JsonSerializer.Serialize(requestBody);
            var content = new StringContent(json, Encoding.UTF8, "application/json");

            var response = await _httpClient.PostAsync(url, content);
            var responseContent = await response.Content.ReadAsStringAsync();

            if (!response.IsSuccessStatusCode)
            {
                return new OllamaResponse
                {
                    Success = false,
                    ErrorMessage = $"Ollama API error: {response.StatusCode} - {responseContent}"
                };
            }

            var ollamaResponse = JsonSerializer.Deserialize<OllamaApiResponse>(responseContent, new JsonSerializerOptions
            {
                PropertyNameCaseInsensitive = true
            });

            if (ollamaResponse?.Response == null)
            {
                return new OllamaResponse
                {
                    Success = false,
                    ErrorMessage = "Invalid response format from Ollama API"
                };
            }

            return new OllamaResponse
            {
                Success = true,
                Content = ollamaResponse.Response,
                TokensUsed = EstimateTokens(ollamaResponse.Response)
            };
        }
        catch (Exception ex)
        {
            return new OllamaResponse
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
        return "llama2"; // Default Ollama model
    }

    private int EstimateTokens(string text)
    {
        // Rough estimation: 1 token ≈ 4 characters
        return text.Length / 4;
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

    private class OllamaResponse
    {
        public bool Success { get; set; }
        public string Content { get; set; } = string.Empty;
        public string ErrorMessage { get; set; } = string.Empty;
        public int TokensUsed { get; set; }
    }

    private class OllamaApiResponse
    {
        public string Response { get; set; } = string.Empty;
        public bool Done { get; set; }
    }
}