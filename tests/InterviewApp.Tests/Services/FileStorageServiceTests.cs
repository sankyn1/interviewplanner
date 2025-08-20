using InterviewApp.Infrastructure.Services;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Logging;
using Moq;
using Xunit;

namespace InterviewApp.Tests.Services;

public class FileStorageServiceTests
{
    private readonly Mock<IConfiguration> _mockConfiguration;
    private readonly Mock<ILogger<FileStorageService>> _mockLogger;
    private readonly FileStorageService _fileStorageService;

    public FileStorageServiceTests()
    {
        _mockConfiguration = new Mock<IConfiguration>();
        _mockLogger = new Mock<ILogger<FileStorageService>>();

        // Setup configuration for local storage (no Azure connection string)
        var mockConnectionStringSection = new Mock<IConfigurationSection>();
        mockConnectionStringSection.Setup(x => x.Value).Returns((string?)null);
        
        _mockConfiguration.Setup(x => x.GetSection("ConnectionStrings:AzureStorage"))
            .Returns(mockConnectionStringSection.Object);
        _mockConfiguration.Setup(x => x["AzureStorage:ContainerName"]).Returns("test-recordings");

        // Mock the GetConnectionString method by setting up the ConnectionStrings section
        var mockConnectionStringsSection = new Mock<IConfigurationSection>();
        var mockAzureStorageSection = new Mock<IConfigurationSection>();
        mockAzureStorageSection.Setup(x => x.Value).Returns((string?)null);
        mockConnectionStringsSection.Setup(x => x["AzureStorage"]).Returns((string?)null);
        mockConnectionStringsSection.Setup(x => x.GetSection("AzureStorage")).Returns(mockAzureStorageSection.Object);
        _mockConfiguration.Setup(x => x.GetSection("ConnectionStrings")).Returns(mockConnectionStringsSection.Object);

        _fileStorageService = new FileStorageService(_mockConfiguration.Object, _mockLogger.Object);
    }

    [Fact]
    public async Task UploadFileAsync_WithStream_ShouldUploadFileLocally_WhenNoAzureConfig()
    {
        // Arrange
        var fileName = "test-recording.webm";
        var fileContent = "test content";
        var contentType = "video/webm";
        
        using var stream = new MemoryStream(System.Text.Encoding.UTF8.GetBytes(fileContent));

        // Act
        var result = await _fileStorageService.UploadFileAsync(fileName, stream, contentType);

        // Assert
        Assert.NotNull(result);
        Assert.Contains(fileName, result);
        Assert.StartsWith("/uploads/", result);
    }

    [Fact]
    public async Task UploadFileAsync_WithByteArray_ShouldUploadFileLocally_WhenNoAzureConfig()
    {
        // Arrange
        var fileName = "test-recording.webm";
        var fileContent = System.Text.Encoding.UTF8.GetBytes("test content");
        var contentType = "video/webm";

        // Act
        var result = await _fileStorageService.UploadFileAsync(fileName, fileContent, contentType);

        // Assert
        Assert.NotNull(result);
        Assert.Contains(fileName, result);
        Assert.StartsWith("/uploads/", result);
    }

    [Fact]
    public async Task DownloadFileAsync_ShouldReturnStream_WhenFileExists()
    {
        // Arrange
        var fileName = "test-download.webm";
        var fileContent = "test download content";
        var contentType = "video/webm";

        // First upload the file
        var fileBytes = System.Text.Encoding.UTF8.GetBytes(fileContent);
        await _fileStorageService.UploadFileAsync(fileName, fileBytes, contentType);

        // Act
        using var result = await _fileStorageService.DownloadFileAsync(fileName);

        // Assert
        Assert.NotNull(result);
        Assert.True(result.CanRead);
        
        using var reader = new StreamReader(result);
        var downloadedContent = await reader.ReadToEndAsync();
        Assert.Equal(fileContent, downloadedContent);
    }

    [Fact]
    public async Task DownloadFileAsync_ShouldThrowFileNotFoundException_WhenFileDoesNotExist()
    {
        // Arrange
        var fileName = "non-existent-file.webm";

        // Act & Assert
        await Assert.ThrowsAsync<FileNotFoundException>(
            () => _fileStorageService.DownloadFileAsync(fileName));
    }

    [Fact]
    public async Task GetSecureUrlAsync_ShouldReturnSimpleUrl_WhenLocalStorage()
    {
        // Arrange
        var fileName = "test-secure.webm";
        var expiration = TimeSpan.FromHours(1);

        // Act
        var result = await _fileStorageService.GetSecureUrlAsync(fileName, expiration);

        // Assert
        Assert.NotNull(result);
        Assert.Equal($"/api/files/{fileName}", result);
    }

    [Fact]
    public async Task DeleteFileAsync_ShouldDeleteFile_WhenFileExists()
    {
        // Arrange
        var fileName = "test-delete.webm";
        var fileContent = System.Text.Encoding.UTF8.GetBytes("test content");
        var contentType = "video/webm";

        // First upload the file
        await _fileStorageService.UploadFileAsync(fileName, fileContent, contentType);

        // Verify file exists
        var existsBefore = await _fileStorageService.FileExistsAsync(fileName);
        Assert.True(existsBefore);

        // Act
        await _fileStorageService.DeleteFileAsync(fileName);

        // Assert
        var existsAfter = await _fileStorageService.FileExistsAsync(fileName);
        Assert.False(existsAfter);
    }

    [Fact]
    public async Task DeleteFileAsync_ShouldNotThrow_WhenFileDoesNotExist()
    {
        // Arrange
        var fileName = "non-existent-file.webm";

        // Act & Assert - Should not throw
        await _fileStorageService.DeleteFileAsync(fileName);
    }

    [Fact]
    public async Task FileExistsAsync_ShouldReturnTrue_WhenFileExists()
    {
        // Arrange
        var fileName = "test-exists.webm";
        var fileContent = System.Text.Encoding.UTF8.GetBytes("test content");
        var contentType = "video/webm";

        // First upload the file
        await _fileStorageService.UploadFileAsync(fileName, fileContent, contentType);

        // Act
        var result = await _fileStorageService.FileExistsAsync(fileName);

        // Assert
        Assert.True(result);
    }

    [Fact]
    public async Task FileExistsAsync_ShouldReturnFalse_WhenFileDoesNotExist()
    {
        // Arrange
        var fileName = "non-existent-file.webm";

        // Act
        var result = await _fileStorageService.FileExistsAsync(fileName);

        // Assert
        Assert.False(result);
    }

    [Theory]
    [InlineData("recording.webm", "video/webm")]
    [InlineData("audio.mp3", "audio/mpeg")]
    [InlineData("transcript.txt", "text/plain")]
    public async Task UploadFileAsync_ShouldHandleDifferentFileTypes(string fileName, string contentType)
    {
        // Arrange
        var fileContent = System.Text.Encoding.UTF8.GetBytes("test content");

        // Act
        var result = await _fileStorageService.UploadFileAsync(fileName, fileContent, contentType);

        // Assert
        Assert.NotNull(result);
        Assert.Contains(fileName, result);
        
        // Verify file was actually uploaded
        var exists = await _fileStorageService.FileExistsAsync(fileName);
        Assert.True(exists);
    }

    [Fact]
    public async Task UploadFileAsync_ShouldHandleLargeFiles()
    {
        // Arrange
        var fileName = "large-recording.webm";
        var largeContent = new byte[1024 * 1024]; // 1MB file
        new Random().NextBytes(largeContent);
        var contentType = "video/webm";

        // Act
        var result = await _fileStorageService.UploadFileAsync(fileName, largeContent, contentType);

        // Assert
        Assert.NotNull(result);
        Assert.Contains(fileName, result);
        
        // Verify file was uploaded and can be downloaded
        var exists = await _fileStorageService.FileExistsAsync(fileName);
        Assert.True(exists);
        
        using var downloadedStream = await _fileStorageService.DownloadFileAsync(fileName);
        using var memoryStream = new MemoryStream();
        await downloadedStream.CopyToAsync(memoryStream);
        var downloadedContent = memoryStream.ToArray();
        
        Assert.Equal(largeContent.Length, downloadedContent.Length);
    }

    [Fact]
    public async Task UploadFileAsync_ShouldOverwriteExistingFile()
    {
        // Arrange
        var fileName = "overwrite-test.webm";
        var originalContent = "original content";
        var newContent = "new content";
        var contentType = "video/webm";

        // Upload original file
        var originalBytes = System.Text.Encoding.UTF8.GetBytes(originalContent);
        await _fileStorageService.UploadFileAsync(fileName, originalBytes, contentType);

        // Act - Upload new content with same filename
        var newBytes = System.Text.Encoding.UTF8.GetBytes(newContent);
        var result = await _fileStorageService.UploadFileAsync(fileName, newBytes, contentType);

        // Assert
        Assert.NotNull(result);
        
        // Verify the file contains the new content
        using var downloadedStream = await _fileStorageService.DownloadFileAsync(fileName);
        using var reader = new StreamReader(downloadedStream);
        var downloadedContent = await reader.ReadToEndAsync();
        
        Assert.Equal(newContent, downloadedContent);
        Assert.NotEqual(originalContent, downloadedContent);
    }

    [Fact]
    public async Task UploadFileAsync_ShouldCreateUploadsDirectory_WhenNotExists()
    {
        // Arrange
        var fileName = "directory-test.webm";
        var fileContent = System.Text.Encoding.UTF8.GetBytes("test content");
        var contentType = "video/webm";

        // Ensure uploads directory doesn't exist (clean up from previous tests)
        var uploadsPath = Path.Combine(Directory.GetCurrentDirectory(), "uploads");
        if (Directory.Exists(uploadsPath))
        {
            Directory.Delete(uploadsPath, true);
        }

        // Act
        var result = await _fileStorageService.UploadFileAsync(fileName, fileContent, contentType);

        // Assert
        Assert.NotNull(result);
        Assert.True(Directory.Exists(uploadsPath));
        
        var filePath = Path.Combine(uploadsPath, fileName);
        Assert.True(File.Exists(filePath));
    }
}