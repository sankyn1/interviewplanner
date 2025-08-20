namespace InterviewApp.Core.Exceptions;

public class RateLimitException : BaseException
{
    public DateTime? RetryAfter { get; }

    public RateLimitException(string message, DateTime? retryAfter = null)
        : base("RATE_LIMIT_EXCEEDED", message)
    {
        RetryAfter = retryAfter;
    }

    public RateLimitException(string message, Exception innerException, DateTime? retryAfter = null)
        : base("RATE_LIMIT_EXCEEDED", message, innerException)
    {
        RetryAfter = retryAfter;
    }
}