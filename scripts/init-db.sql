-- Initialize database for Interview App
-- This script runs when the PostgreSQL container starts for the first time

-- Create extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- Create database if it doesn't exist (handled by POSTGRES_DB env var)
-- CREATE DATABASE interview_app;

-- Set timezone
SET timezone = 'UTC';

-- Create initial roles and permissions
DO $$
BEGIN
    -- Create application roles
    IF NOT EXISTS (SELECT FROM pg_catalog.pg_roles WHERE rolname = 'interview_app_user') THEN
        CREATE ROLE interview_app_user WITH LOGIN PASSWORD 'app_user_password';
    END IF;
    
    IF NOT EXISTS (SELECT FROM pg_catalog.pg_roles WHERE rolname = 'interview_app_readonly') THEN
        CREATE ROLE interview_app_readonly WITH LOGIN PASSWORD 'readonly_password';
    END IF;
END
$$;

-- Grant permissions
GRANT CONNECT ON DATABASE interview_app TO interview_app_user;
GRANT CONNECT ON DATABASE interview_app TO interview_app_readonly;

-- Create schema for application
CREATE SCHEMA IF NOT EXISTS interview_app AUTHORIZATION postgres;

-- Grant schema permissions
GRANT USAGE ON SCHEMA interview_app TO interview_app_user;
GRANT USAGE ON SCHEMA interview_app TO interview_app_readonly;
GRANT CREATE ON SCHEMA interview_app TO interview_app_user;

-- Set default privileges for future tables
ALTER DEFAULT PRIVILEGES IN SCHEMA interview_app GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO interview_app_user;
ALTER DEFAULT PRIVILEGES IN SCHEMA interview_app GRANT SELECT ON TABLES TO interview_app_readonly;
ALTER DEFAULT PRIVILEGES IN SCHEMA interview_app GRANT USAGE, SELECT ON SEQUENCES TO interview_app_user;