namespace InterviewApp.Core.Exceptions;

public abstract class BaseException : Exception
{
    public string ErrorCode { get; }
    public Dictionary<string, object>? Details { get; }

    protected BaseException(string errorCode, string message, Dictionary<string, object>? details = null) 
        : base(message)
    {
        ErrorCode = errorCode;
        Details = details;
    }

    protected BaseException(string errorCode, string message, Exception innerException, Dictionary<string, object>? details = null) 
        : base(message, innerException)
    {
        ErrorCode = errorCode;
        Details = details;
    }
}