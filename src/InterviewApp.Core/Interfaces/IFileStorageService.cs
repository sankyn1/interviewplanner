namespace InterviewApp.Core.Interfaces;

public interface IFileStorageService
{
    Task<string> UploadFileAsync(string fileName, Stream fileStream, string contentType);
    Task<string> UploadFileAsync(string fileName, byte[] fileData, string contentType);
    Task<Stream> DownloadFileAsync(string fileName);
    Task<string> GetSecureUrlAsync(string fileName, TimeSpan expiration);
    Task DeleteFileAsync(string fileName);
    Task<bool> FileExistsAsync(string fileName);
    Task<bool> IsHealthyAsync();
}