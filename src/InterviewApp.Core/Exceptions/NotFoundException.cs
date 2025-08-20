namespace InterviewApp.Core.Exceptions;

public class NotFoundException : BaseException
{
    public NotFoundException(string resourceName, object resourceId)
        : base("NOT_FOUND", $"{resourceName} with ID '{resourceId}' was not found")
    {
    }

    public NotFoundException(string message)
        : base("NOT_FOUND", message)
    {
    }

    public NotFoundException(string message, Exception innerException)
        : base("NOT_FOUND", message, innerException)
    {
    }
}