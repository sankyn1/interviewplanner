using InterviewApp.Core.Interfaces;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Logging;
using Azure.Storage.Blobs;
using Azure.Storage.Sas;

namespace InterviewApp.Infrastructure.Services;

public class FileStorageService : IFileStorageService
{
    private readonly BlobServiceClient? _blobServiceClient;
    private readonly string _containerName;
    private readonly ILogger<FileStorageService> _logger;

    public FileStorageService(IConfiguration configuration, ILogger<FileStorageService> logger)
    {
        _logger = logger;
        var connectionString = configuration.GetConnectionString("AzureStorage");
        _containerName = configuration["AzureStorage:ContainerName"] ?? "recordings";
        
        if (string.IsNullOrEmpty(connectionString))
        {
            // Fallback to local file storage for development
            _logger.LogWarning("Azure Storage connection string not found, using local file storage");
        }
        else
        {
            _blobServiceClient = new BlobServiceClient(connectionString);
        }
    }

    public async Task<string> UploadFileAsync(string fileName, Stream fileStream, string contentType)
    {
        try
        {
            if (_blobServiceClient == null)
            {
                return await UploadFileLocallyAsync(fileName, fileStream);
            }

            var containerClient = _blobServiceClient.GetBlobContainerClient(_containerName);
            await containerClient.CreateIfNotExistsAsync();

            var blobClient = containerClient.GetBlobClient(fileName);
            
            var uploadOptions = new Azure.Storage.Blobs.Models.BlobUploadOptions
            {
                HttpHeaders = new Azure.Storage.Blobs.Models.BlobHttpHeaders
                {
                    ContentType = contentType
                }
            };

            await blobClient.UploadAsync(fileStream, uploadOptions);
            
            _logger.LogInformation("File uploaded successfully: {FileName}", fileName);
            return blobClient.Uri.ToString();
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error uploading file: {FileName}", fileName);
            throw;
        }
    }

    public async Task<string> UploadFileAsync(string fileName, byte[] fileData, string contentType)
    {
        using var stream = new MemoryStream(fileData);
        return await UploadFileAsync(fileName, stream, contentType);
    }

    public async Task<Stream> DownloadFileAsync(string fileName)
    {
        try
        {
            if (_blobServiceClient == null)
            {
                return await DownloadFileLocallyAsync(fileName);
            }

            var containerClient = _blobServiceClient.GetBlobContainerClient(_containerName);
            var blobClient = containerClient.GetBlobClient(fileName);

            var response = await blobClient.DownloadStreamingAsync();
            return response.Value.Content;
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error downloading file: {FileName}", fileName);
            throw;
        }
    }

    public async Task<string> GetSecureUrlAsync(string fileName, TimeSpan expiration)
    {
        try
        {
            if (_blobServiceClient == null)
            {
                // For local storage, return a simple URL (in production this should be secured)
                return $"/api/files/{fileName}";
            }

            var containerClient = _blobServiceClient.GetBlobContainerClient(_containerName);
            var blobClient = containerClient.GetBlobClient(fileName);

            if (!await blobClient.ExistsAsync())
            {
                throw new FileNotFoundException($"File not found: {fileName}");
            }

            if (blobClient.CanGenerateSasUri)
            {
                var sasBuilder = new BlobSasBuilder
                {
                    BlobContainerName = _containerName,
                    BlobName = fileName,
                    Resource = "b",
                    ExpiresOn = DateTimeOffset.UtcNow.Add(expiration)
                };

                sasBuilder.SetPermissions(BlobSasPermissions.Read);

                return blobClient.GenerateSasUri(sasBuilder).ToString();
            }

            return blobClient.Uri.ToString();
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error generating secure URL for file: {FileName}", fileName);
            throw;
        }
    }

    public async Task DeleteFileAsync(string fileName)
    {
        try
        {
            if (_blobServiceClient == null)
            {
                await DeleteFileLocallyAsync(fileName);
                return;
            }

            var containerClient = _blobServiceClient.GetBlobContainerClient(_containerName);
            var blobClient = containerClient.GetBlobClient(fileName);

            await blobClient.DeleteIfExistsAsync();
            _logger.LogInformation("File deleted successfully: {FileName}", fileName);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error deleting file: {FileName}", fileName);
            throw;
        }
    }

    public async Task<bool> FileExistsAsync(string fileName)
    {
        try
        {
            if (_blobServiceClient == null)
            {
                return await FileExistsLocallyAsync(fileName);
            }

            var containerClient = _blobServiceClient.GetBlobContainerClient(_containerName);
            var blobClient = containerClient.GetBlobClient(fileName);

            var response = await blobClient.ExistsAsync();
            return response.Value;
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error checking file existence: {FileName}", fileName);
            return false;
        }
    }

    // Local file storage fallback methods for development
    private async Task<string> UploadFileLocallyAsync(string fileName, Stream fileStream)
    {
        var uploadsPath = Path.Combine(Directory.GetCurrentDirectory(), "uploads");
        Directory.CreateDirectory(uploadsPath);
        
        var filePath = Path.Combine(uploadsPath, fileName);
        
        using var fileStreamLocal = new FileStream(filePath, FileMode.Create);
        await fileStream.CopyToAsync(fileStreamLocal);
        
        return $"/uploads/{fileName}";
    }

    private async Task<Stream> DownloadFileLocallyAsync(string fileName)
    {
        var filePath = Path.Combine(Directory.GetCurrentDirectory(), "uploads", fileName);
        
        if (!File.Exists(filePath))
        {
            throw new FileNotFoundException($"File not found: {fileName}");
        }
        
        var fileBytes = await File.ReadAllBytesAsync(filePath);
        return new MemoryStream(fileBytes);
    }

    private async Task DeleteFileLocallyAsync(string fileName)
    {
        var filePath = Path.Combine(Directory.GetCurrentDirectory(), "uploads", fileName);
        
        if (File.Exists(filePath))
        {
            File.Delete(filePath);
        }
        
        await Task.CompletedTask;
    }

    private async Task<bool> FileExistsLocallyAsync(string fileName)
    {
        var filePath = Path.Combine(Directory.GetCurrentDirectory(), "uploads", fileName);
        return await Task.FromResult(File.Exists(filePath));
    }

    public async Task<bool> IsHealthyAsync()
    {
        try
        {
            if (_blobServiceClient == null)
            {
                // For local storage, check if we can create the uploads directory
                var uploadsPath = Path.Combine(Directory.GetCurrentDirectory(), "uploads");
                Directory.CreateDirectory(uploadsPath);
                return await Task.FromResult(true);
            }

            // For Azure Blob Storage, try to get container properties
            var containerClient = _blobServiceClient.GetBlobContainerClient(_containerName);
            await containerClient.GetPropertiesAsync();
            return true;
        }
        catch (Exception ex)
        {
            _logger.LogWarning(ex, "File storage health check failed");
            return false;
        }
    }
}