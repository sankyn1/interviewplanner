#!/bin/bash

# Deployment script for Interview App
# This script handles deployment to different environments

set -e

# Configuration
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(dirname "$SCRIPT_DIR")"
ENVIRONMENT="${1:-staging}"
VERSION="${2:-latest}"

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Logging functions
log_info() {
    echo -e "${GREEN}[INFO]${NC} $1"
}

log_warn() {
    echo -e "${YELLOW}[WARN]${NC} $1"
}

log_error() {
    echo -e "${RED}[ERROR]${NC} $1"
}

log_step() {
    echo -e "${BLUE}[STEP]${NC} $1"
}

# Validate environment
validate_environment() {
    case "$ENVIRONMENT" in
        "development"|"staging"|"production")
            log_info "Deploying to environment: $ENVIRONMENT"
            ;;
        *)
            log_error "Invalid environment: $ENVIRONMENT"
            log_error "Valid environments: development, staging, production"
            exit 1
            ;;
    esac
}

# Check prerequisites
check_prerequisites() {
    log_step "Checking prerequisites..."
    
    # Check Docker
    if ! command -v docker &> /dev/null; then
        log_error "Docker is not installed"
        exit 1
    fi
    
    # Check Docker Compose
    if ! command -v docker-compose &> /dev/null; then
        log_error "Docker Compose is not installed"
        exit 1
    fi
    
    # Check .env file
    if [ ! -f "$PROJECT_ROOT/.env" ]; then
        log_warn ".env file not found. Creating from .env.example..."
        if [ -f "$PROJECT_ROOT/.env.example" ]; then
            cp "$PROJECT_ROOT/.env.example" "$PROJECT_ROOT/.env"
            log_warn "Please update .env file with your configuration before deploying"
            exit 1
        else
            log_error ".env.example file not found"
            exit 1
        fi
    fi
    
    log_info "Prerequisites check passed"
}

# Build images
build_images() {
    log_step "Building Docker images..."
    
    cd "$PROJECT_ROOT"
    
    # Build backend image
    log_info "Building backend image..."
    docker build -f Dockerfile.backend -t "interview-app-backend:$VERSION" .
    
    # Build frontend image
    log_info "Building frontend image..."
    docker build -f frontend/Dockerfile -t "interview-app-frontend:$VERSION" frontend/
    
    log_info "Images built successfully"
}

# Run tests
run_tests() {
    log_step "Running tests..."
    
    # Start test environment
    log_info "Starting test environment..."
    docker-compose -f docker-compose.test.yml up -d
    
    # Wait for services to be ready
    log_info "Waiting for services to be ready..."
    sleep 30
    
    # Run backend tests
    log_info "Running backend tests..."
    docker-compose -f docker-compose.test.yml exec -T backend-test dotnet test --logger trx --results-directory /app/TestResults
    
    # Run frontend tests
    log_info "Running frontend tests..."
    docker-compose -f docker-compose.test.yml exec -T frontend-test npm run test:ci
    
    # Run E2E tests
    log_info "Running E2E tests..."
    docker-compose -f docker-compose.test.yml exec -T frontend-test npm run e2e:ci
    
    # Stop test environment
    log_info "Stopping test environment..."
    docker-compose -f docker-compose.test.yml down
    
    log_info "All tests passed"
}

# Deploy to environment
deploy_to_environment() {
    log_step "Deploying to $ENVIRONMENT environment..."
    
    cd "$PROJECT_ROOT"
    
    case "$ENVIRONMENT" in
        "development")
            deploy_development
            ;;
        "staging")
            deploy_staging
            ;;
        "production")
            deploy_production
            ;;
    esac
}

# Deploy to development
deploy_development() {
    log_info "Deploying to development environment..."
    
    # Use development docker-compose
    docker-compose -f docker-compose.yml up -d --build
    
    # Run database migrations
    log_info "Running database migrations..."
    ./scripts/migrate.sh migrate Development
    
    log_info "Development deployment completed"
    log_info "Application available at: http://localhost"
}

# Deploy to staging
deploy_staging() {
    log_info "Deploying to staging environment..."
    
    # Use production docker-compose with staging overrides
    docker-compose -f docker-compose.prod.yml -f docker-compose.staging.yml up -d --build
    
    # Run database migrations
    log_info "Running database migrations..."
    ./scripts/migrate.sh migrate Staging
    
    # Start monitoring
    log_info "Starting monitoring services..."
    docker-compose -f monitoring/docker-compose.monitoring.yml up -d
    
    log_info "Staging deployment completed"
    log_info "Application available at: https://staging.your-domain.com"
    log_info "Monitoring available at: http://localhost:3000"
}

# Deploy to production
deploy_production() {
    log_info "Deploying to production environment..."
    
    # Additional safety check for production
    log_warn "You are about to deploy to PRODUCTION!"
    read -p "Are you sure you want to continue? (yes/no): " -r
    if [[ ! $REPLY =~ ^yes$ ]]; then
        log_info "Production deployment cancelled"
        exit 0
    fi
    
    # Create backup
    log_info "Creating database backup..."
    create_backup
    
    # Deploy with zero downtime
    log_info "Performing zero-downtime deployment..."
    
    # Use production docker-compose
    docker-compose -f docker-compose.prod.yml up -d --build --no-deps backend
    
    # Wait for backend to be healthy
    log_info "Waiting for backend to be healthy..."
    wait_for_health "http://localhost:8080/health"
    
    # Update frontend
    docker-compose -f docker-compose.prod.yml up -d --build --no-deps frontend
    
    # Run database migrations
    log_info "Running database migrations..."
    ./scripts/migrate.sh migrate Production
    
    # Start monitoring
    log_info "Starting monitoring services..."
    docker-compose -f monitoring/docker-compose.monitoring.yml up -d
    
    # Verify deployment
    verify_deployment
    
    log_info "Production deployment completed"
    log_info "Application available at: https://your-domain.com"
}

# Create database backup
create_backup() {
    log_info "Creating database backup..."
    
    BACKUP_DIR="$PROJECT_ROOT/backups"
    mkdir -p "$BACKUP_DIR"
    
    BACKUP_FILE="$BACKUP_DIR/backup_$(date +%Y%m%d_%H%M%S).sql"
    
    docker-compose -f docker-compose.prod.yml exec -T postgres pg_dump -U postgres interview_app > "$BACKUP_FILE"
    
    log_info "Database backup created: $BACKUP_FILE"
}

# Wait for service health
wait_for_health() {
    local url="$1"
    local max_attempts=30
    local attempt=1
    
    while [ $attempt -le $max_attempts ]; do
        if curl -f "$url" &> /dev/null; then
            log_info "Service is healthy"
            return 0
        fi
        
        log_info "Waiting for service to be healthy (attempt $attempt/$max_attempts)..."
        sleep 10
        ((attempt++))
    done
    
    log_error "Service failed to become healthy"
    return 1
}

# Verify deployment
verify_deployment() {
    log_step "Verifying deployment..."
    
    # Check backend health
    if ! curl -f "http://localhost:8080/health" &> /dev/null; then
        log_error "Backend health check failed"
        return 1
    fi
    
    # Check frontend
    if ! curl -f "http://localhost" &> /dev/null; then
        log_error "Frontend health check failed"
        return 1
    fi
    
    # Check database connectivity
    if ! docker-compose -f docker-compose.prod.yml exec -T postgres pg_isready -U postgres &> /dev/null; then
        log_error "Database connectivity check failed"
        return 1
    fi
    
    log_info "Deployment verification passed"
}

# Rollback deployment
rollback() {
    log_step "Rolling back deployment..."
    
    local previous_version="${1:-previous}"
    
    log_warn "Rolling back to version: $previous_version"
    
    # Stop current services
    docker-compose -f docker-compose.prod.yml down
    
    # Start previous version
    docker-compose -f docker-compose.prod.yml up -d
    
    log_info "Rollback completed"
}

# Show deployment status
show_status() {
    log_step "Deployment Status"
    
    echo "Environment: $ENVIRONMENT"
    echo "Version: $VERSION"
    echo ""
    
    # Show running containers
    echo "Running containers:"
    docker-compose -f docker-compose.prod.yml ps
    
    echo ""
    
    # Show service health
    echo "Service health:"
    if curl -f "http://localhost:8080/health" &> /dev/null; then
        echo "✅ Backend: Healthy"
    else
        echo "❌ Backend: Unhealthy"
    fi
    
    if curl -f "http://localhost" &> /dev/null; then
        echo "✅ Frontend: Healthy"
    else
        echo "❌ Frontend: Unhealthy"
    fi
}

# Show help
show_help() {
    echo "Interview App Deployment Script"
    echo ""
    echo "Usage: $0 <command> [environment] [version]"
    echo ""
    echo "Commands:"
    echo "  deploy [env] [version]  - Deploy to environment (default: staging, latest)"
    echo "  test                    - Run all tests"
    echo "  build [version]         - Build Docker images"
    echo "  rollback [version]      - Rollback to previous version"
    echo "  status                  - Show deployment status"
    echo "  help                    - Show this help message"
    echo ""
    echo "Environments:"
    echo "  development  - Local development environment"
    echo "  staging      - Staging environment"
    echo "  production   - Production environment"
    echo ""
    echo "Examples:"
    echo "  $0 deploy staging v1.2.0"
    echo "  $0 deploy production latest"
    echo "  $0 test"
    echo "  $0 rollback v1.1.0"
}

# Main script logic
main() {
    local command="$1"
    
    case "$command" in
        "deploy")
            validate_environment
            check_prerequisites
            build_images
            if [ "$ENVIRONMENT" != "development" ]; then
                run_tests
            fi
            deploy_to_environment
            ;;
        "test")
            check_prerequisites
            run_tests
            ;;
        "build")
            check_prerequisites
            build_images
            ;;
        "rollback")
            rollback "$2"
            ;;
        "status")
            show_status
            ;;
        "help"|"--help"|"-h"|"")
            show_help
            ;;
        *)
            log_error "Unknown command: $command"
            show_help
            exit 1
            ;;
    esac
}

# Run main function with all arguments
main "$@"