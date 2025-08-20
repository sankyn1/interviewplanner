#!/bin/bash

# Database migration script for Interview App
# This script handles database migrations and environment setup

set -e

# Configuration
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(dirname "$SCRIPT_DIR")"
API_PROJECT="$PROJECT_ROOT/src/InterviewApp.API"

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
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

# Check if .NET CLI is available
check_dotnet() {
    if ! command -v dotnet &> /dev/null; then
        log_error ".NET CLI is not installed or not in PATH"
        exit 1
    fi
    
    log_info "Using .NET version: $(dotnet --version)"
}

# Check if Entity Framework tools are installed
check_ef_tools() {
    if ! dotnet tool list -g | grep -q "dotnet-ef"; then
        log_warn "Entity Framework tools not found. Installing..."
        dotnet tool install --global dotnet-ef
    fi
    
    log_info "Using EF Core tools version: $(dotnet ef --version)"
}

# Wait for database to be ready
wait_for_database() {
    local connection_string="$1"
    local max_attempts=30
    local attempt=1
    
    log_info "Waiting for database to be ready..."
    
    while [ $attempt -le $max_attempts ]; do
        if dotnet ef database update --project "$API_PROJECT" --connection "$connection_string" --no-build 2>/dev/null; then
            log_info "Database is ready"
            return 0
        fi
        
        log_warn "Database not ready (attempt $attempt/$max_attempts). Waiting 5 seconds..."
        sleep 5
        ((attempt++))
    done
    
    log_error "Database failed to become ready after $max_attempts attempts"
    return 1
}

# Run database migrations
run_migrations() {
    local environment="${1:-Development}"
    local connection_string="$2"
    
    log_info "Running database migrations for environment: $environment"
    
    cd "$API_PROJECT"
    
    # Build the project first
    log_info "Building the project..."
    dotnet build --configuration Release
    
    # Run migrations
    if [ -n "$connection_string" ]; then
        log_info "Using provided connection string"
        dotnet ef database update --connection "$connection_string" --configuration Release
    else
        log_info "Using connection string from appsettings"
        ASPNETCORE_ENVIRONMENT="$environment" dotnet ef database update --configuration Release
    fi
    
    log_info "Database migrations completed successfully"
}

# Create a new migration
create_migration() {
    local migration_name="$1"
    
    if [ -z "$migration_name" ]; then
        log_error "Migration name is required"
        echo "Usage: $0 create-migration <migration_name>"
        exit 1
    fi
    
    log_info "Creating new migration: $migration_name"
    
    cd "$API_PROJECT"
    dotnet ef migrations add "$migration_name"
    
    log_info "Migration '$migration_name' created successfully"
}

# Seed initial data
seed_data() {
    local environment="${1:-Development}"
    
    log_info "Seeding initial data for environment: $environment"
    
    cd "$API_PROJECT"
    ASPNETCORE_ENVIRONMENT="$environment" dotnet run --configuration Release -- --seed-data
    
    log_info "Data seeding completed successfully"
}

# Reset database (drop and recreate)
reset_database() {
    local environment="${1:-Development}"
    local connection_string="$2"
    
    log_warn "This will drop and recreate the database. All data will be lost!"
    read -p "Are you sure you want to continue? (y/N): " -n 1 -r
    echo
    
    if [[ ! $REPLY =~ ^[Yy]$ ]]; then
        log_info "Operation cancelled"
        exit 0
    fi
    
    log_info "Resetting database for environment: $environment"
    
    cd "$API_PROJECT"
    
    # Drop database
    if [ -n "$connection_string" ]; then
        dotnet ef database drop --connection "$connection_string" --force
    else
        ASPNETCORE_ENVIRONMENT="$environment" dotnet ef database drop --force
    fi
    
    # Run migrations
    run_migrations "$environment" "$connection_string"
    
    # Seed data
    seed_data "$environment"
    
    log_info "Database reset completed successfully"
}

# Show help
show_help() {
    echo "Database Migration Script for Interview App"
    echo ""
    echo "Usage: $0 <command> [options]"
    echo ""
    echo "Commands:"
    echo "  migrate [environment] [connection_string]  - Run database migrations"
    echo "  create-migration <name>                    - Create a new migration"
    echo "  seed [environment]                         - Seed initial data"
    echo "  reset [environment] [connection_string]    - Reset database (drop and recreate)"
    echo "  wait-for-db <connection_string>            - Wait for database to be ready"
    echo "  help                                       - Show this help message"
    echo ""
    echo "Examples:"
    echo "  $0 migrate Production"
    echo "  $0 create-migration AddUserRoles"
    echo "  $0 seed Development"
    echo "  $0 reset Development"
    echo "  $0 wait-for-db 'Host=localhost;Database=interview_app;Username=postgres;Password=postgres'"
}

# Main script logic
main() {
    local command="$1"
    
    case "$command" in
        "migrate")
            check_dotnet
            check_ef_tools
            run_migrations "$2" "$3"
            ;;
        "create-migration")
            check_dotnet
            check_ef_tools
            create_migration "$2"
            ;;
        "seed")
            check_dotnet
            seed_data "$2"
            ;;
        "reset")
            check_dotnet
            check_ef_tools
            reset_database "$2" "$3"
            ;;
        "wait-for-db")
            check_dotnet
            check_ef_tools
            wait_for_database "$2"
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