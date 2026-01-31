# Rockfall Detection System - Docker Deployment Guide

This guide provides comprehensive instructions for deploying the Rockfall Detection System using Docker and Docker Compose.

## Table of Contents

1. [Prerequisites](#prerequisites)
2. [Quick Start](#quick-start)
3. [Configuration](#configuration)
4. [Deployment](#deployment)
5. [Monitoring and Maintenance](#monitoring-and-maintenance)
6. [Troubleshooting](#troubleshooting)
7. [Production Considerations](#production-considerations)

## Prerequisites

### System Requirements

- **Operating System**: Linux (recommended), macOS, or Windows with WSL2
- **RAM**: Minimum 4GB, recommended 8GB+
- **Storage**: At least 10GB free space
- **CPU**: 2+ cores recommended

### Required Software

1. **Docker** (version 20.10+)
   ```bash
   # Ubuntu/Debian
   curl -fsSL https://get.docker.com -o get-docker.sh
   sh get-docker.sh
   
   # Or download from: https://docs.docker.com/get-docker/
   ```

2. **Docker Compose** (version 2.0+)
   ```bash
   # Usually included with Docker Desktop
   # Or install separately:
   pip install docker-compose
   ```

3. **Git** (for cloning the repository)
   ```bash
   # Ubuntu/Debian
   sudo apt update && sudo apt install git
   
   # CentOS/RHEL
   sudo yum install git
   ```

## Quick Start

### 1. Clone and Setup

```bash
# Clone the repository
git clone <your-repository-url>
cd rockfall

# Make deployment scripts executable (Linux/macOS)
chmod +x docker/deploy.sh

# Copy environment configuration
cp .env.docker.example .env.docker
```

### 2. Configure Environment

Edit `.env.docker` with your settings:

```bash
# Open with your preferred editor
nano .env.docker
# or
vim .env.docker
```

**Required configurations:**
- MongoDB credentials
- JWT secret
- Email/SMS notification settings
- External API endpoints

### 3. Deploy

```bash
# Linux/macOS
./docker/deploy.sh up

# Windows
docker\deploy.bat up

# Or using docker-compose directly
docker-compose --env-file .env.docker up -d
```

### 4. Verify Deployment

```bash
# Check service status
./docker/deploy.sh status

# Check health endpoints
./docker/deploy.sh health

# View logs
./docker/deploy.sh logs
```

The system will be available at:
- **Frontend**: http://localhost:80
- **API**: http://localhost:5000
- **ML API**: http://localhost:8000

## Configuration

### Environment Variables

The `.env.docker` file contains all configuration options:

#### Core Application Settings
```env
NODE_ENV=production
APP_NAME=Rockfall Detection System
APP_VERSION=1.0.0
PORT=5000
```

#### Database Configuration
```env
# MongoDB
MONGODB_URI=mongodb://mongodb:27017/rockfall
MONGODB_USERNAME=rockfall_user
MONGODB_PASSWORD=your_secure_password
MONGODB_DATABASE=rockfall

# Redis (optional, for ML backend caching)
REDIS_URL=redis://redis:6379
```

#### Security
```env
# JWT Configuration
JWT_SECRET=your_super_secure_jwt_secret_key_here
JWT_EXPIRE=24h
JWT_REFRESH_EXPIRE=7d

# Encryption
ENCRYPTION_KEY=your_32_character_encryption_key
```

#### File Storage
```env
# Upload Configuration
UPLOAD_DIR=/app/uploads
MAX_FILE_SIZE=10485760
ALLOWED_EXTENSIONS=jpg,jpeg,png,gif,webp
```

#### Notification Services
```env
# Email (Nodemailer)
EMAIL_SERVICE=gmail
EMAIL_USER=your-email@gmail.com
EMAIL_PASS=your-app-password
EMAIL_FROM=noreply@rockfall.com

# SMS (Twilio)
TWILIO_ACCOUNT_SID=your_twilio_account_sid
TWILIO_AUTH_TOKEN=your_twilio_auth_token
TWILIO_PHONE_NUMBER=+1234567890
```

#### ML Backend
```env
# Python ML Service
ML_BACKEND_URL=http://ml-backend:8000
MODEL_PATH=/app/models
MOCK_PREDICTIONS=false
```

#### External APIs
```env
# Weather API (optional)
WEATHER_API_KEY=your_weather_api_key
WEATHER_API_URL=https://api.openweathermap.org/data/2.5

# Geological API (optional)
GEO_API_KEY=your_geological_api_key
```

### Service-Specific Configuration

#### Frontend Configuration
- Nginx serves the React build
- Environment variables are injected at runtime
- Reverse proxy configuration included

#### Backend Configuration
- Express.js server with production optimizations
- Health checks and graceful shutdown
- Comprehensive logging

#### ML Backend Configuration
- Flask with Gunicorn WSGI server
- Model loading and caching
- Fallback to mock predictions

#### Database Configuration
- MongoDB with authentication
- Data persistence via Docker volumes
- Initialization scripts

## Deployment

### Using Deployment Scripts

#### Linux/macOS
```bash
# Build all images
./docker/deploy.sh build

# Start all services
./docker/deploy.sh up

# View logs
./docker/deploy.sh logs

# Check status
./docker/deploy.sh status

# Stop services
./docker/deploy.sh down
```

#### Windows
```cmd
# Build all images
docker\deploy.bat build

# Start all services
docker\deploy.bat up

# View logs
docker\deploy.bat logs

# Check status
docker\deploy.bat status

# Stop services
docker\deploy.bat down
```

### Manual Docker Compose

```bash
# Build and start
docker-compose --env-file .env.docker up -d --build

# View logs
docker-compose --env-file .env.docker logs -f

# Stop and remove
docker-compose --env-file .env.docker down

# Remove volumes (WARNING: This deletes data)
docker-compose --env-file .env.docker down -v
```

### Service Management

#### Individual Service Control
```bash
# Start specific service
docker-compose --env-file .env.docker up -d backend

# View service logs
docker-compose --env-file .env.docker logs -f ml-backend

# Restart service
docker-compose --env-file .env.docker restart frontend

# Scale service (if configured)
docker-compose --env-file .env.docker up -d --scale backend=2
```

#### Service Dependencies

The services start in this order:
1. **MongoDB** - Database
2. **Redis** - Cache (optional)
3. **ML Backend** - Python ML service
4. **Backend** - Node.js API server
5. **Frontend** - React app with Nginx
6. **Nginx** - Reverse proxy

## Monitoring and Maintenance

### Health Checks

#### Automated Health Checks
```bash
# Check all services
./docker/deploy.sh health

# Check specific endpoints
curl http://localhost:5000/health
curl http://localhost:8000/health
```

#### Manual Health Verification
```bash
# Service status
docker-compose --env-file .env.docker ps

# Resource usage
docker stats

# Service logs
docker-compose --env-file .env.docker logs --tail=100 backend
```

### Backup and Restore

#### Database Backup
```bash
# Create backup
./docker/deploy.sh backup

# Backup with custom name
docker-compose --env-file .env.docker exec mongodb mongodump \
  --db rockfall --archive --gzip > backup_$(date +%Y%m%d).gz
```

#### Database Restore
```bash
# Restore from backup
./docker/deploy.sh restore backup/mongodb_backup_20240101_120000.gz

# Manual restore
docker-compose --env-file .env.docker exec -T mongodb \
  mongorestore --archive --gzip < backup_file.gz
```

#### File System Backup
```bash
# Backup uploaded files
docker run --rm -v rockfall_uploads:/data -v $(pwd)/backup:/backup \
  alpine tar czf /backup/uploads_$(date +%Y%m%d).tar.gz -C /data .

# Restore uploaded files
docker run --rm -v rockfall_uploads:/data -v $(pwd)/backup:/backup \
  alpine tar xzf /backup/uploads_backup.tar.gz -C /data
```

### Log Management

#### Log Rotation
```bash
# Configure Docker log rotation in daemon.json
{
  "log-driver": "json-file",
  "log-opts": {
    "max-size": "10m",
    "max-file": "3"
  }
}
```

#### Centralized Logging (Optional)
```bash
# Add ELK stack or similar
# Example with Fluentd
docker-compose --env-file .env.docker --file docker-compose.yml \
  --file docker-compose.logging.yml up -d
```

### Updates and Upgrades

#### Application Updates
```bash
# Pull latest images and restart
./docker/deploy.sh update

# Manual update process
git pull
docker-compose --env-file .env.docker build --no-cache
docker-compose --env-file .env.docker up -d
```

#### Rolling Updates (Zero Downtime)
```bash
# Update services one by one
docker-compose --env-file .env.docker up -d --no-deps backend
docker-compose --env-file .env.docker up -d --no-deps frontend
```

## Troubleshooting

### Common Issues

#### Service Won't Start
```bash
# Check logs
docker-compose --env-file .env.docker logs service-name

# Check configuration
docker-compose --env-file .env.docker config

# Restart service
docker-compose --env-file .env.docker restart service-name
```

#### Database Connection Issues
```bash
# Check MongoDB status
docker-compose --env-file .env.docker exec mongodb mongosh

# Verify network connectivity
docker-compose --env-file .env.docker exec backend ping mongodb

# Check environment variables
docker-compose --env-file .env.docker exec backend env | grep MONGODB
```

#### Performance Issues
```bash
# Check resource usage
docker stats

# Monitor logs for errors
docker-compose --env-file .env.docker logs -f --tail=100

# Scale services if needed
docker-compose --env-file .env.docker up -d --scale backend=2
```

#### File Upload Issues
```bash
# Check upload volume
docker volume inspect rockfall_uploads

# Verify permissions
docker-compose --env-file .env.docker exec backend ls -la /app/uploads

# Check disk space
df -h
```

### Debug Mode

#### Enable Debug Logging
```env
# In .env.docker
NODE_ENV=development
LOG_LEVEL=debug
FLASK_DEBUG=true
```

#### Access Service Shells
```bash
# Backend shell
./docker/deploy.sh shell backend

# ML backend shell
./docker/deploy.sh shell ml-backend

# Database shell
./docker/deploy.sh shell mongodb
```

### Network Issues

#### Port Conflicts
```bash
# Check port usage
netstat -tulpn | grep :80
netstat -tulpn | grep :5000

# Change ports in .env.docker if needed
FRONTEND_PORT=8080
BACKEND_PORT=3000
```

#### Firewall Configuration
```bash
# Ubuntu/Debian
sudo ufw allow 80/tcp
sudo ufw allow 443/tcp

# CentOS/RHEL
sudo firewall-cmd --permanent --add-port=80/tcp
sudo firewall-cmd --reload
```

## Production Considerations

### Security

#### SSL/TLS Configuration
```nginx
# Add to nginx.conf for HTTPS
server {
    listen 443 ssl;
    ssl_certificate /etc/ssl/certs/your-cert.crt;
    ssl_certificate_key /etc/ssl/private/your-key.key;
    # ... rest of configuration
}
```

#### Environment Security
```bash
# Secure environment file permissions
chmod 600 .env.docker

# Use secrets management
docker swarm init
echo "your_secret" | docker secret create jwt_secret -
```

#### Network Security
```bash
# Create isolated networks
docker network create --driver bridge rockfall-network

# Use internal networks in docker-compose.yml
networks:
  internal:
    driver: bridge
    internal: true
```

### Scalability

#### Horizontal Scaling
```bash
# Scale backend services
docker-compose --env-file .env.docker up -d --scale backend=3

# Add load balancer configuration
# Update nginx.conf with upstream configuration
```

#### Database Scaling
```bash
# MongoDB replica set
# Add replica set configuration to docker-compose.yml
```

### Monitoring

#### Production Monitoring Stack
```bash
# Add monitoring services
# - Prometheus for metrics
# - Grafana for dashboards
# - AlertManager for alerts
```

#### Application Performance Monitoring
```bash
# Add APM tools
# - New Relic
# - Datadog
# - Application Insights
```

### Backup Strategy

#### Automated Backups
```bash
# Cron job for regular backups
0 2 * * * /path/to/rockfall/docker/deploy.sh backup
```

#### Disaster Recovery
```bash
# Multi-region deployment
# Database replication
# File storage redundancy
```

### Maintenance Windows

#### Planned Maintenance
```bash
# Graceful shutdown
docker-compose --env-file .env.docker stop

# Maintenance tasks
# - Database optimization
# - Log cleanup
# - Security updates

# Restart services
docker-compose --env-file .env.docker start
```

## Support and Documentation

### Getting Help

- **Documentation**: Check this README and inline code comments
- **Logs**: Always check service logs first
- **Health Checks**: Use built-in health endpoints
- **Community**: Search for similar issues in Docker/Node.js/Flask communities

### Additional Resources

- [Docker Documentation](https://docs.docker.com/)
- [Docker Compose Reference](https://docs.docker.com/compose/)
- [Express.js Guide](https://expressjs.com/en/guide/)
- [Flask Documentation](https://flask.palletsprojects.com/)
- [MongoDB Manual](https://docs.mongodb.com/manual/)
- [Nginx Documentation](https://nginx.org/en/docs/)

---

**Note**: This system is designed for geological monitoring and safety purposes. Ensure proper testing and validation before deploying in critical environments.