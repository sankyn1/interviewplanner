namespace InterviewApp.Core.Exceptions;

public class ValidationException : BaseException
{
    public IEnumerable<ValidationError>? Errors { get; }

    public ValidationException(string message, IEnumerable<ValidationError>? errors = null)
        : base("VALIDATION_ERROR", message)
    {
        Errors = errors;
    }

    public ValidationException(string message, Exception innerException, IEnumerable<ValidationError>? errors = null)
        : base("VALIDATION_ERROR", message, innerException)
    {
        Errors = errors;
    }
}

public class ValidationError
{
    public string PropertyName { get; set; } = string.Empty;
    public string ErrorMessage { get; set; } = string.Empty;
    public object? AttemptedValue { get; set; }
}