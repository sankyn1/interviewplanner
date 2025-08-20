# Interview App Deployment Guide

This document provides comprehensive instructions for deploying the Interview Taking App with AI Q&A Panel to different environments.

## Table of Contents

- [Prerequisites](#prerequisites)
- [Environment Setup](#environment-setup)
- [Docker Containers](#docker-containers)
- [CI/CD Pipeline](#cicd-pipeline)
- [Database Migrations](#database-migrations)
- [Production Configuration](#production-configuration)
- [Monitoring and Alerting](#monitoring-and-alerting)
- [End-to-End Testing](#end-to-end-testing)
- [Deployment Scripts](#deployment-scripts)
- [Troubleshooting](#troubleshooting)

## Prerequisites

### Required Software

- **Docker** (v20.10+)
- **Docker Compose** (v2.0+)
- **.NET SDK** (v8.0+)
- **Node.js** (v18+)
- **npm** (v9+)

### Required Services

- **PostgreSQL** (v15+)
- **Redis** (v7+)
- **NGINX** (for production)

## Environment Setup

### 1. Clone the Repository

```bash
git clone <repository-url>
cd interview-app
```

### 2. Environment Configuration

Copy the example environment file and configure it:

```bash
cp .env.example .env
```

Update the `.env` file with your configuration:

```env
# Database Configuration
POSTGRES_DB=interview_app
POSTGRES_USER=postgres
POSTGRES_PASSWORD=your_secure_password

# Redis Configuration
REDIS_PASSWORD=your_redis_password

# JWT Configuration
JWT_SECRET_KEY=your_jwt_secret_key_minimum_32_characters
JWT_ISSUER=interview-app
JWT_AUDIENCE=interview-app-users

# AI Provider API Keys
OPENAI_API_KEY=your_openai_api_key
CLAUDE_API_KEY=your_claude_api_key
GEMINI_API_KEY=your_gemini_api_key

# Email Configuration
SENDGRID_API_KEY=your_sendgrid_api_key

# Storage Configuration
AZURE_STORAGE_CONNECTION_STRING=your_azure_storage_connection_string
```

## Docker Containers

### Backend Container

The backend container is built using the `Dockerfile.backend`:

- **Base Image**: `mcr.microsoft.com/dotnet/aspnet:8.0`
- **Build Stage**: Multi-stage build for optimized image size
- **Security**: Non-root user, health checks
- **Ports**: 8080 (HTTP), 8081 (HTTPS)

### Frontend Container

The frontend container is built using `frontend/Dockerfile`:

- **Base Image**: `nginx:alpine`
- **Build Stage**: Node.js for building, NGINX for serving
- **Security**: Custom NGINX configuration, security headers
- **Port**: 80

### Build Images

```bash
# Build backend image
docker build -f Dockerfile.backend -t interview-app-backend:latest .

# Build frontend image
docker build -f frontend/Dockerfile -t interview-app-frontend:latest frontend/
```

## CI/CD Pipeline

The CI/CD pipeline is configured using GitHub Actions (`.github/workflows/ci-cd.yml`):

### Pipeline Stages

1. **Backend Tests**: Unit and integration tests
2. **Frontend Tests**: Unit tests and linting
3. **E2E Tests**: End-to-end testing with Playwright
4. **Security Scan**: Vulnerability scanning with Trivy
5. **Build and Push**: Docker image building and registry push
6. **Deploy**: Automated deployment to staging/production

### Triggering Deployments

- **Staging**: Push to `develop` branch
- **Production**: Push to `main` branch
- **Manual**: Workflow dispatch

### Environment Secrets

Configure the following secrets in your GitHub repository:

- `POSTGRES_PASSWORD`
- `REDIS_PASSWORD`
- `JWT_SECRET_KEY`
- `OPENAI_API_KEY`
- `CLAUDE_API_KEY`
- `GEMINI_API_KEY`
- `SENDGRID_API_KEY`
- `AZURE_STORAGE_CONNECTION_STRING`

## Database Migrations

### Migration Scripts

Use the provided migration scripts for database management:

**Linux/macOS:**
```bash
# Run migrations
./scripts/migrate.sh migrate Production

# Create new migration
./scripts/migrate.sh create-migration AddNewFeature

# Reset database (development only)
./scripts/migrate.sh reset Development
```

**Windows:**
```powershell
# Run migrations
.\scripts\migrate.ps1 migrate Production

# Create new migration
.\scripts\migrate.ps1 create-migration -MigrationName AddNewFeature

# Reset database (development only)
.\scripts\migrate.ps1 reset Development
```

### Manual Migration

If you need to run migrations manually:

```bash
cd src/InterviewApp.API
dotnet ef database update --configuration Release
```

## Production Configuration

### Security Hardening

The production configuration includes:

- **HTTPS Enforcement**: Redirect HTTP to HTTPS
- **Security Headers**: HSTS, CSP, X-Frame-Options, etc.
- **Rate Limiting**: API and authentication endpoints
- **Input Validation**: File upload restrictions
- **Data Encryption**: API keys and sensitive data

### NGINX Configuration

The production NGINX configuration (`nginx/nginx.conf`) includes:

- SSL/TLS termination
- Security headers
- Rate limiting
- Gzip compression
- Static file caching
- WebSocket support for SignalR

### SSL Certificates

For production deployment, obtain SSL certificates:

1. **Let's Encrypt** (recommended for free certificates)
2. **Commercial CA** (for enterprise deployments)

Place certificates in `nginx/ssl/`:
- `cert.pem` - Certificate file
- `key.pem` - Private key file

## Monitoring and Alerting

### Monitoring Stack

The monitoring setup includes:

- **Prometheus**: Metrics collection
- **Grafana**: Visualization and dashboards
- **AlertManager**: Alert routing and notifications
- **Loki**: Log aggregation
- **Node Exporter**: System metrics
- **cAdvisor**: Container metrics

### Starting Monitoring

```bash
docker-compose -f monitoring/docker-compose.monitoring.yml up -d
```

### Access Points

- **Grafana**: http://localhost:3000 (admin/password from env)
- **Prometheus**: http://localhost:9090
- **AlertManager**: http://localhost:9093

### Alert Configuration

Configure alerts in `monitoring/prometheus/alert_rules.yml`:

- High CPU/Memory usage
- Disk space low
- Application down
- High error rates
- AI service failures
- WebRTC connection issues

### Notification Channels

Configure notification channels in `monitoring/alertmanager/alertmanager.yml`:

- Email notifications
- Slack integration
- Webhook endpoints

## End-to-End Testing

### Playwright Configuration

E2E tests are configured using Playwright (`frontend/playwright.config.ts`):

- **Browsers**: Chrome, Firefox, Safari, Edge
- **Mobile**: Chrome Mobile, Safari Mobile
- **Reporters**: HTML, JSON, JUnit

### Running E2E Tests

```bash
cd frontend

# Install Playwright browsers
npm run e2e:install

# Run E2E tests
npm run e2e

# Run with UI
npm run e2e:headed

# Debug tests
npm run e2e:debug
```

### Test Coverage

The E2E tests cover:

- Complete interview workflow
- User role management
- AI integration
- WebRTC functionality
- Recording and transcription
- Error handling scenarios
- Security validation
- Performance testing

## Deployment Scripts

### Deployment Commands

**Linux/macOS:**
```bash
# Deploy to staging
./scripts/deploy.sh deploy staging

# Deploy to production
./scripts/deploy.sh deploy production

# Run tests only
./scripts/deploy.sh test

# Build images
./scripts/deploy.sh build

# Check status
./scripts/deploy.sh status

# Rollback
./scripts/deploy.sh rollback v1.0.0
```

**Windows:**
```powershell
# Deploy to staging
.\scripts\deploy.ps1 deploy staging

# Deploy to production
.\scripts\deploy.ps1 deploy production

# Run tests only
.\scripts\deploy.ps1 test

# Build images
.\scripts\deploy.ps1 build

# Check status
.\scripts\deploy.ps1 status

# Rollback
.\scripts\deploy.ps1 rollback v1.0.0
```

### Deployment Environments

#### Development
- Local development environment
- Hot reload enabled
- Debug logging
- Mock services for AI providers

#### Staging
- Production-like environment
- Full monitoring stack
- Real AI provider integration
- Automated testing

#### Production
- High availability setup
- Security hardening
- Performance optimization
- Comprehensive monitoring
- Automated backups

## Troubleshooting

### Common Issues

#### 1. Database Connection Issues

**Symptoms**: Application fails to start, database connection errors

**Solutions**:
```bash
# Check database status
docker-compose ps postgres

# View database logs
docker-compose logs postgres

# Test connection
docker-compose exec postgres pg_isready -U postgres
```

#### 2. AI Service Integration Issues

**Symptoms**: AI features not working, API key errors

**Solutions**:
- Verify API keys in environment variables
- Check AI service rate limits
- Review AI service logs
- Test with different AI providers

#### 3. WebRTC Connection Issues

**Symptoms**: Video calls not connecting, audio/video issues

**Solutions**:
- Check TURN server configuration
- Verify firewall settings
- Test with different browsers
- Review WebRTC logs

#### 4. Recording Service Issues

**Symptoms**: Recording fails, storage errors

**Solutions**:
- Check storage service configuration
- Verify storage permissions
- Monitor disk space
- Review recording service logs

### Log Analysis

#### Application Logs
```bash
# Backend logs
docker-compose logs backend

# Frontend logs
docker-compose logs frontend

# Database logs
docker-compose logs postgres
```

#### Monitoring Logs
```bash
# Prometheus logs
docker-compose -f monitoring/docker-compose.monitoring.yml logs prometheus

# Grafana logs
docker-compose -f monitoring/docker-compose.monitoring.yml logs grafana
```

### Performance Optimization

#### Database Optimization
- Index optimization
- Query performance analysis
- Connection pooling configuration
- Read replica setup

#### Application Optimization
- Caching strategies
- CDN configuration
- Image optimization
- Bundle size reduction

#### Infrastructure Optimization
- Load balancer configuration
- Auto-scaling setup
- Resource allocation
- Network optimization

### Security Considerations

#### Regular Security Tasks
- Update dependencies
- Rotate API keys
- Review access logs
- Security vulnerability scans
- SSL certificate renewal

#### Backup and Recovery
- Database backups
- Configuration backups
- Disaster recovery testing
- Data retention policies

## Support and Maintenance

### Regular Maintenance Tasks

1. **Weekly**:
   - Review monitoring alerts
   - Check system performance
   - Update dependencies

2. **Monthly**:
   - Security vulnerability assessment
   - Performance optimization review
   - Backup verification

3. **Quarterly**:
   - Disaster recovery testing
   - Security audit
   - Capacity planning review

### Getting Help

For deployment issues:

1. Check this documentation
2. Review application logs
3. Check monitoring dashboards
4. Contact the development team

### Version Management

- Use semantic versioning (MAJOR.MINOR.PATCH)
- Tag releases in Git
- Maintain changelog
- Document breaking changes

---

This deployment guide provides comprehensive instructions for setting up and maintaining the Interview Taking App in production environments. Follow the security best practices and monitoring guidelines to ensure a reliable and secure deployment.