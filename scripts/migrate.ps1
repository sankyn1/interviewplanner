# Database migration script for Interview App (PowerShell version)
# This script handles database migrations and environment setup

param(
    [Parameter(Position=0)]
    [string]$Command,
    
    [Parameter(Position=1)]
    [string]$Environment = "Development",
    
    [Parameter(Position=2)]
    [string]$ConnectionString,
    
    [Parameter(Position=3)]
    [string]$MigrationName
)

# Configuration
$ScriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$ProjectRoot = Split-Path -Parent $ScriptDir
$ApiProject = Join-Path $ProjectRoot "src\InterviewApp.API"

# Logging functions
function Write-Info {
    param([string]$Message)
    Write-Host "[INFO] $Message" -ForegroundColor Green
}

function Write-Warn {
    param([string]$Message)
    Write-Host "[WARN] $Message" -ForegroundColor Yellow
}

function Write-Error {
    param([string]$Message)
    Write-Host "[ERROR] $Message" -ForegroundColor Red
}

# Check if .NET CLI is available
function Test-DotNet {
    try {
        $version = dotnet --version
        Write-Info "Using .NET version: $version"
        return $true
    }
    catch {
        Write-Error ".NET CLI is not installed or not in PATH"
        return $false
    }
}

# Check if Entity Framework tools are installed
function Test-EFTools {
    try {
        $tools = dotnet tool list -g | Select-String "dotnet-ef"
        if (-not $tools) {
            Write-Warn "Entity Framework tools not found. Installing..."
            dotnet tool install --global dotnet-ef
        }
        
        $version = dotnet ef --version
        Write-Info "Using EF Core tools version: $version"
        return $true
    }
    catch {
        Write-Error "Failed to check or install Entity Framework tools"
        return $false
    }
}

# Wait for database to be ready
function Wait-ForDatabase {
    param([string]$ConnectionString)
    
    $maxAttempts = 30
    $attempt = 1
    
    Write-Info "Waiting for database to be ready..."
    
    while ($attempt -le $maxAttempts) {
        try {
            Push-Location $ApiProject
            dotnet ef database update --connection $ConnectionString --no-build 2>$null
            Pop-Location
            Write-Info "Database is ready"
            return $true
        }
        catch {
            Write-Warn "Database not ready (attempt $attempt/$maxAttempts). Waiting 5 seconds..."
            Start-Sleep -Seconds 5
            $attempt++
        }
    }
    
    Write-Error "Database failed to become ready after $maxAttempts attempts"
    return $false
}

# Run database migrations
function Invoke-Migrations {
    param(
        [string]$Environment = "Development",
        [string]$ConnectionString
    )
    
    Write-Info "Running database migrations for environment: $Environment"
    
    Push-Location $ApiProject
    
    try {
        # Build the project first
        Write-Info "Building the project..."
        dotnet build --configuration Release
        
        # Run migrations
        if ($ConnectionString) {
            Write-Info "Using provided connection string"
            dotnet ef database update --connection $ConnectionString --configuration Release
        }
        else {
            Write-Info "Using connection string from appsettings"
            $env:ASPNETCORE_ENVIRONMENT = $Environment
            dotnet ef database update --configuration Release
        }
        
        Write-Info "Database migrations completed successfully"
        return $true
    }
    catch {
        Write-Error "Migration failed: $($_.Exception.Message)"
        return $false
    }
    finally {
        Pop-Location
    }
}

# Create a new migration
function New-Migration {
    param([string]$MigrationName)
    
    if (-not $MigrationName) {
        Write-Error "Migration name is required"
        Write-Host "Usage: .\migrate.ps1 create-migration -MigrationName <name>"
        return $false
    }
    
    Write-Info "Creating new migration: $MigrationName"
    
    Push-Location $ApiProject
    
    try {
        dotnet ef migrations add $MigrationName
        Write-Info "Migration '$MigrationName' created successfully"
        return $true
    }
    catch {
        Write-Error "Failed to create migration: $($_.Exception.Message)"
        return $false
    }
    finally {
        Pop-Location
    }
}

# Seed initial data
function Invoke-SeedData {
    param([string]$Environment = "Development")
    
    Write-Info "Seeding initial data for environment: $Environment"
    
    Push-Location $ApiProject
    
    try {
        $env:ASPNETCORE_ENVIRONMENT = $Environment
        dotnet run --configuration Release -- --seed-data
        Write-Info "Data seeding completed successfully"
        return $true
    }
    catch {
        Write-Error "Data seeding failed: $($_.Exception.Message)"
        return $false
    }
    finally {
        Pop-Location
    }
}

# Reset database (drop and recreate)
function Reset-Database {
    param(
        [string]$Environment = "Development",
        [string]$ConnectionString
    )
    
    Write-Warn "This will drop and recreate the database. All data will be lost!"
    $confirmation = Read-Host "Are you sure you want to continue? (y/N)"
    
    if ($confirmation -ne 'y' -and $confirmation -ne 'Y') {
        Write-Info "Operation cancelled"
        return $true
    }
    
    Write-Info "Resetting database for environment: $Environment"
    
    Push-Location $ApiProject
    
    try {
        # Drop database
        if ($ConnectionString) {
            dotnet ef database drop --connection $ConnectionString --force
        }
        else {
            $env:ASPNETCORE_ENVIRONMENT = $Environment
            dotnet ef database drop --force
        }
        
        # Run migrations
        $success = Invoke-Migrations -Environment $Environment -ConnectionString $ConnectionString
        if (-not $success) {
            return $false
        }
        
        # Seed data
        $success = Invoke-SeedData -Environment $Environment
        if (-not $success) {
            return $false
        }
        
        Write-Info "Database reset completed successfully"
        return $true
    }
    catch {
        Write-Error "Database reset failed: $($_.Exception.Message)"
        return $false
    }
    finally {
        Pop-Location
    }
}

# Show help
function Show-Help {
    Write-Host "Database Migration Script for Interview App"
    Write-Host ""
    Write-Host "Usage: .\migrate.ps1 <command> [options]"
    Write-Host ""
    Write-Host "Commands:"
    Write-Host "  migrate [environment] [connection_string]  - Run database migrations"
    Write-Host "  create-migration <name>                    - Create a new migration"
    Write-Host "  seed [environment]                         - Seed initial data"
    Write-Host "  reset [environment] [connection_string]    - Reset database (drop and recreate)"
    Write-Host "  wait-for-db <connection_string>            - Wait for database to be ready"
    Write-Host "  help                                       - Show this help message"
    Write-Host ""
    Write-Host "Examples:"
    Write-Host "  .\migrate.ps1 migrate Production"
    Write-Host "  .\migrate.ps1 create-migration -MigrationName AddUserRoles"
    Write-Host "  .\migrate.ps1 seed Development"
    Write-Host "  .\migrate.ps1 reset Development"
}

# Main script logic
function Main {
    if (-not (Test-DotNet)) {
        exit 1
    }
    
    switch ($Command.ToLower()) {
        "migrate" {
            if (-not (Test-EFTools)) { exit 1 }
            $success = Invoke-Migrations -Environment $Environment -ConnectionString $ConnectionString
            if (-not $success) { exit 1 }
        }
        "create-migration" {
            if (-not (Test-EFTools)) { exit 1 }
            $success = New-Migration -MigrationName $MigrationName
            if (-not $success) { exit 1 }
        }
        "seed" {
            $success = Invoke-SeedData -Environment $Environment
            if (-not $success) { exit 1 }
        }
        "reset" {
            if (-not (Test-EFTools)) { exit 1 }
            $success = Reset-Database -Environment $Environment -ConnectionString $ConnectionString
            if (-not $success) { exit 1 }
        }
        "wait-for-db" {
            if (-not (Test-EFTools)) { exit 1 }
            $success = Wait-ForDatabase -ConnectionString $ConnectionString
            if (-not $success) { exit 1 }
        }
        { $_ -in @("help", "--help", "-h", "") } {
            Show-Help
        }
        default {
            Write-Error "Unknown command: $Command"
            Show-Help
            exit 1
        }
    }
}

# Run main function
Main