namespace InterviewApp.Core.Exceptions;

public class BusinessLogicException : BaseException
{
    public BusinessLogicException(string errorCode, string message, Dictionary<string, object>? details = null)
        : base(errorCode, message, details)
    {
    }

    public BusinessLogicException(string errorCode, string message, Exception innerException, Dictionary<string, object>? details = null)
        : base(errorCode, message, innerException, details)
    {
    }
}