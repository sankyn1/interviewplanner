namespace InterviewApp.Core.Exceptions;

public class ForbiddenException : BaseException
{
    public ForbiddenException(string message)
        : base("FORBIDDEN", message)
    {
    }

    public ForbiddenException(string message, Exception innerException)
        : base("FORBIDDEN", message, innerException)
    {
    }
}