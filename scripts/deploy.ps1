# Deployment script for Interview App (PowerShell version)
# This script handles deployment to different environments

param(
    [Parameter(Position=0)]
    [string]$Command,
    
    [Parameter(Position=1)]
    [string]$Environment = "staging",
    
    [Parameter(Position=2)]
    [string]$Version = "latest"
)

# Configuration
$ScriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$ProjectRoot = Split-Path -Parent $ScriptDir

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

function Write-Step {
    param([string]$Message)
    Write-Host "[STEP] $Message" -ForegroundColor Blue
}

# Validate environment
function Test-Environment {
    switch ($Environment.ToLower()) {
        { $_ -in @("development", "staging", "production") } {
            Write-Info "Deploying to environment: $Environment"
            return $true
        }
        default {
            Write-Error "Invalid environment: $Environment"
            Write-Error "Valid environments: development, staging, production"
            return $false
        }
    }
}

# Check prerequisites
function Test-Prerequisites {
    Write-Step "Checking prerequisites..."
    
    # Check Docker
    try {
        docker --version | Out-Null
    }
    catch {
        Write-Error "Docker is not installed"
        return $false
    }
    
    # Check Docker Compose
    try {
        docker-compose --version | Out-Null
    }
    catch {
        Write-Error "Docker Compose is not installed"
        return $false
    }
    
    # Check .env file
    $envFile = Join-Path $ProjectRoot ".env"
    if (-not (Test-Path $envFile)) {
        Write-Warn ".env file not found. Creating from .env.example..."
        $envExample = Join-Path $ProjectRoot ".env.example"
        if (Test-Path $envExample) {
            Copy-Item $envExample $envFile
            Write-Warn "Please update .env file with your configuration before deploying"
            return $false
        }
        else {
            Write-Error ".env.example file not found"
            return $false
        }
    }
    
    Write-Info "Prerequisites check passed"
    return $true
}

# Build images
function Build-Images {
    Write-Step "Building Docker images..."
    
    Push-Location $ProjectRoot
    
    try {
        # Build backend image
        Write-Info "Building backend image..."
        docker build -f Dockerfile.backend -t "interview-app-backend:$Version" .
        
        # Build frontend image
        Write-Info "Building frontend image..."
        docker build -f frontend/Dockerfile -t "interview-app-frontend:$Version" frontend/
        
        Write-Info "Images built successfully"
        return $true
    }
    catch {
        Write-Error "Failed to build images: $($_.Exception.Message)"
        return $false
    }
    finally {
        Pop-Location
    }
}

# Run tests
function Invoke-Tests {
    Write-Step "Running tests..."
    
    Push-Location $ProjectRoot
    
    try {
        # Start test environment
        Write-Info "Starting test environment..."
        docker-compose -f docker-compose.test.yml up -d
        
        # Wait for services to be ready
        Write-Info "Waiting for services to be ready..."
        Start-Sleep -Seconds 30
        
        # Run backend tests
        Write-Info "Running backend tests..."
        docker-compose -f docker-compose.test.yml exec -T backend-test dotnet test --logger trx --results-directory /app/TestResults
        
        # Run frontend tests
        Write-Info "Running frontend tests..."
        docker-compose -f docker-compose.test.yml exec -T frontend-test npm run test:ci
        
        # Run E2E tests
        Write-Info "Running E2E tests..."
        docker-compose -f docker-compose.test.yml exec -T frontend-test npm run e2e:ci
        
        Write-Info "All tests passed"
        return $true
    }
    catch {
        Write-Error "Tests failed: $($_.Exception.Message)"
        return $false
    }
    finally {
        # Stop test environment
        Write-Info "Stopping test environment..."
        docker-compose -f docker-compose.test.yml down
        Pop-Location
    }
}

# Deploy to environment
function Deploy-ToEnvironment {
    Write-Step "Deploying to $Environment environment..."
    
    Push-Location $ProjectRoot
    
    try {
        switch ($Environment.ToLower()) {
            "development" { return Deploy-Development }
            "staging" { return Deploy-Staging }
            "production" { return Deploy-Production }
        }
    }
    finally {
        Pop-Location
    }
}

# Deploy to development
function Deploy-Development {
    Write-Info "Deploying to development environment..."
    
    # Use development docker-compose
    docker-compose -f docker-compose.yml up -d --build
    
    # Run database migrations
    Write-Info "Running database migrations..."
    & "$ScriptDir\migrate.ps1" migrate Development
    
    Write-Info "Development deployment completed"
    Write-Info "Application available at: http://localhost"
    return $true
}

# Deploy to staging
function Deploy-Staging {
    Write-Info "Deploying to staging environment..."
    
    # Use production docker-compose with staging overrides
    docker-compose -f docker-compose.prod.yml up -d --build
    
    # Run database migrations
    Write-Info "Running database migrations..."
    & "$ScriptDir\migrate.ps1" migrate Staging
    
    # Start monitoring
    Write-Info "Starting monitoring services..."
    docker-compose -f monitoring/docker-compose.monitoring.yml up -d
    
    Write-Info "Staging deployment completed"
    Write-Info "Application available at: https://staging.your-domain.com"
    Write-Info "Monitoring available at: http://localhost:3000"
    return $true
}

# Deploy to production
function Deploy-Production {
    Write-Info "Deploying to production environment..."
    
    # Additional safety check for production
    Write-Warn "You are about to deploy to PRODUCTION!"
    $confirmation = Read-Host "Are you sure you want to continue? (yes/no)"
    
    if ($confirmation -ne 'yes') {
        Write-Info "Production deployment cancelled"
        return $true
    }
    
    # Create backup
    Write-Info "Creating database backup..."
    New-Backup
    
    # Deploy with zero downtime
    Write-Info "Performing zero-downtime deployment..."
    
    # Use production docker-compose
    docker-compose -f docker-compose.prod.yml up -d --build --no-deps backend
    
    # Wait for backend to be healthy
    Write-Info "Waiting for backend to be healthy..."
    if (-not (Wait-ForHealth "http://localhost:8080/health")) {
        return $false
    }
    
    # Update frontend
    docker-compose -f docker-compose.prod.yml up -d --build --no-deps frontend
    
    # Run database migrations
    Write-Info "Running database migrations..."
    & "$ScriptDir\migrate.ps1" migrate Production
    
    # Start monitoring
    Write-Info "Starting monitoring services..."
    docker-compose -f monitoring/docker-compose.monitoring.yml up -d
    
    # Verify deployment
    if (-not (Test-Deployment)) {
        return $false
    }
    
    Write-Info "Production deployment completed"
    Write-Info "Application available at: https://your-domain.com"
    return $true
}

# Create database backup
function New-Backup {
    Write-Info "Creating database backup..."
    
    $BackupDir = Join-Path $ProjectRoot "backups"
    if (-not (Test-Path $BackupDir)) {
        New-Item -ItemType Directory -Path $BackupDir | Out-Null
    }
    
    $BackupFile = Join-Path $BackupDir "backup_$(Get-Date -Format 'yyyyMMdd_HHmmss').sql"
    
    docker-compose -f docker-compose.prod.yml exec -T postgres pg_dump -U postgres interview_app > $BackupFile
    
    Write-Info "Database backup created: $BackupFile"
}

# Wait for service health
function Wait-ForHealth {
    param([string]$Url)
    
    $maxAttempts = 30
    $attempt = 1
    
    while ($attempt -le $maxAttempts) {
        try {
            $response = Invoke-WebRequest -Uri $Url -UseBasicParsing -TimeoutSec 5
            if ($response.StatusCode -eq 200) {
                Write-Info "Service is healthy"
                return $true
            }
        }
        catch {
            Write-Info "Waiting for service to be healthy (attempt $attempt/$maxAttempts)..."
            Start-Sleep -Seconds 10
            $attempt++
        }
    }
    
    Write-Error "Service failed to become healthy"
    return $false
}

# Verify deployment
function Test-Deployment {
    Write-Step "Verifying deployment..."
    
    # Check backend health
    try {
        $response = Invoke-WebRequest -Uri "http://localhost:8080/health" -UseBasicParsing
        if ($response.StatusCode -ne 200) {
            Write-Error "Backend health check failed"
            return $false
        }
    }
    catch {
        Write-Error "Backend health check failed"
        return $false
    }
    
    # Check frontend
    try {
        $response = Invoke-WebRequest -Uri "http://localhost" -UseBasicParsing
        if ($response.StatusCode -ne 200) {
            Write-Error "Frontend health check failed"
            return $false
        }
    }
    catch {
        Write-Error "Frontend health check failed"
        return $false
    }
    
    Write-Info "Deployment verification passed"
    return $true
}

# Rollback deployment
function Invoke-Rollback {
    param([string]$PreviousVersion = "previous")
    
    Write-Step "Rolling back deployment..."
    Write-Warn "Rolling back to version: $PreviousVersion"
    
    Push-Location $ProjectRoot
    
    try {
        # Stop current services
        docker-compose -f docker-compose.prod.yml down
        
        # Start previous version
        docker-compose -f docker-compose.prod.yml up -d
        
        Write-Info "Rollback completed"
        return $true
    }
    catch {
        Write-Error "Rollback failed: $($_.Exception.Message)"
        return $false
    }
    finally {
        Pop-Location
    }
}

# Show deployment status
function Show-Status {
    Write-Step "Deployment Status"
    
    Write-Host "Environment: $Environment"
    Write-Host "Version: $Version"
    Write-Host ""
    
    # Show running containers
    Write-Host "Running containers:"
    docker-compose -f docker-compose.prod.yml ps
    
    Write-Host ""
    
    # Show service health
    Write-Host "Service health:"
    try {
        $response = Invoke-WebRequest -Uri "http://localhost:8080/health" -UseBasicParsing
        if ($response.StatusCode -eq 200) {
            Write-Host "✅ Backend: Healthy" -ForegroundColor Green
        }
        else {
            Write-Host "❌ Backend: Unhealthy" -ForegroundColor Red
        }
    }
    catch {
        Write-Host "❌ Backend: Unhealthy" -ForegroundColor Red
    }
    
    try {
        $response = Invoke-WebRequest -Uri "http://localhost" -UseBasicParsing
        if ($response.StatusCode -eq 200) {
            Write-Host "✅ Frontend: Healthy" -ForegroundColor Green
        }
        else {
            Write-Host "❌ Frontend: Unhealthy" -ForegroundColor Red
        }
    }
    catch {
        Write-Host "❌ Frontend: Unhealthy" -ForegroundColor Red
    }
}

# Show help
function Show-Help {
    Write-Host "Interview App Deployment Script"
    Write-Host ""
    Write-Host "Usage: .\deploy.ps1 <command> [environment] [version]"
    Write-Host ""
    Write-Host "Commands:"
    Write-Host "  deploy [env] [version]  - Deploy to environment (default: staging, latest)"
    Write-Host "  test                    - Run all tests"
    Write-Host "  build [version]         - Build Docker images"
    Write-Host "  rollback [version]      - Rollback to previous version"
    Write-Host "  status                  - Show deployment status"
    Write-Host "  help                    - Show this help message"
    Write-Host ""
    Write-Host "Environments:"
    Write-Host "  development  - Local development environment"
    Write-Host "  staging      - Staging environment"
    Write-Host "  production   - Production environment"
    Write-Host ""
    Write-Host "Examples:"
    Write-Host "  .\deploy.ps1 deploy staging v1.2.0"
    Write-Host "  .\deploy.ps1 deploy production latest"
    Write-Host "  .\deploy.ps1 test"
    Write-Host "  .\deploy.ps1 rollback v1.1.0"
}

# Main script logic
function Main {
    if (-not (Test-Environment)) {
        exit 1
    }
    
    switch ($Command.ToLower()) {
        "deploy" {
            if (-not (Test-Prerequisites)) { exit 1 }
            if (-not (Build-Images)) { exit 1 }
            if ($Environment.ToLower() -ne "development") {
                if (-not (Invoke-Tests)) { exit 1 }
            }
            if (-not (Deploy-ToEnvironment)) { exit 1 }
        }
        "test" {
            if (-not (Test-Prerequisites)) { exit 1 }
            if (-not (Invoke-Tests)) { exit 1 }
        }
        "build" {
            if (-not (Test-Prerequisites)) { exit 1 }
            if (-not (Build-Images)) { exit 1 }
        }
        "rollback" {
            if (-not (Invoke-Rollback $Version)) { exit 1 }
        }
        "status" {
            Show-Status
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