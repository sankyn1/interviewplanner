namespace InterviewApp.Core.Exceptions;

public class ExternalServiceException : BaseException
{
    public string ServiceName { get; }

    public ExternalServiceException(string serviceName, string message)
        : base("EXTERNAL_SERVICE_ERROR", message)
    {
        ServiceName = serviceName;
    }

    public ExternalServiceException(string serviceName, string message, Exception innerException)
        : base("EXTERNAL_SERVICE_ERROR", message, innerException)
    {
        ServiceName = serviceName;
    }
}