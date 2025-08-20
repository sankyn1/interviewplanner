# Interview Taking App with AI Q&A Panel

A comprehensive platform for conducting technical interviews with AI-powered question generation and assistance.

## Project Structure

```
InterviewApp/
├── src/
│   ├── InterviewApp.API/          # ASP.NET Core Web API
│   ├── InterviewApp.Core/         # Domain models and interfaces
│   └── InterviewApp.Infrastructure/ # Data access and external services
├── InterviewApp.sln               # Solution file
└── README.md
```

## Prerequisites

- .NET 8.0 SDK
- PostgreSQL 12+
- Visual Studio 2022 or VS Code

## Getting Started

### 1. Clone the Repository

```bash
git clone <repository-url>
cd interview-app
```

### 2. Setup PostgreSQL Database

1. Install PostgreSQL if not already installed
2. Create a database named `InterviewAppDb_Dev` for development
3. Update the connection string in `src/InterviewApp.API/appsettings.Development.json`

### 3. Install Dependencies

```bash
dotnet restore
```

### 4. Run Database Migrations

```bash
cd src/InterviewApp.API
dotnet ef migrations add InitialCreate
dotnet ef database update
```

### 5. Run the Application

```bash
cd src/InterviewApp.API
dotnet run
```

The API will be available at:
- HTTP: `http://localhost:5000`
- HTTPS: `https://localhost:5001`
- Swagger UI: `https://localhost:5001/swagger`

## Configuration

### Database Connection

Update the connection string in `appsettings.json` or `appsettings.Development.json`:

```json
{
  "ConnectionStrings": {
    "DefaultConnection": "Host=localhost;Database=InterviewAppDb;Username=your_username;Password=your_password"
  }
}
```

### JWT Settings

Configure JWT authentication settings in `appsettings.json`:

```json
{
  "JwtSettings": {
    "SecretKey": "YourSuperSecretKeyThatIsAtLeast32CharactersLong!",
    "Issuer": "InterviewApp",
    "Audience": "InterviewAppUsers",
    "ExpirationInMinutes": 60,
    "RefreshTokenExpirationInDays": 7
  }
}
```

## API Endpoints

### Health Check
- `GET /health` - Basic health check
- `GET /api/health` - Detailed health information
- `GET /api/health/detailed` - Extended health information

## Logging

The application uses Serilog for structured logging:
- Console output for development
- File logging to `logs/interview-app-{date}.txt`
- Configurable log levels via `appsettings.json`

## Development

### Adding New Migrations

```bash
cd src/InterviewApp.API
dotnet ef migrations add <MigrationName>
dotnet ef database update
```

### Running Tests

```bash
dotnet test
```

## Architecture

- **Clean Architecture** with separation of concerns
- **Entity Framework Core** for data access
- **ASP.NET Core Identity** for authentication
- **JWT Bearer** authentication
- **Serilog** for structured logging
- **PostgreSQL** as the primary database
- **SignalR** for real-time communication (configured, ready for implementation)

## Next Steps

This foundational setup provides:
- ✅ Project structure with proper separation of concerns
- ✅ Entity Framework Core with PostgreSQL configuration
- ✅ ASP.NET Core Identity setup
- ✅ JWT authentication configuration
- ✅ Logging with Serilog
- ✅ CORS configuration for Angular frontend
- ✅ Global exception handling
- ✅ Health check endpoints
- ✅ SignalR configuration for real-time features

Ready for implementing the next tasks in the implementation plan.