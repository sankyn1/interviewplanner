namespace InterviewApp.Core.Exceptions;

public class ConflictException : BaseException
{
    public ConflictException(string message)
        : base("CONFLICT", message)
    {
    }

    public ConflictException(string message, Exception innerException)
        : base("CONFLICT", message, innerException)
    {
    }
}