# Rockfall Detection System - Production README

A comprehensive AI-powered rockfall detection and monitoring system built with the MERN stack and Python ML backend.

## 🚀 Features

### Core Capabilities
- **AI-Powered Detection**: Advanced machine learning models for rockfall identification
- **Real-time Monitoring**: Live dashboard with WebSocket updates
- **Multi-channel Alerts**: Email, SMS, and in-app notifications
- **Image Processing**: Automated analysis of geological imagery
- **Historical Analysis**: Trend tracking and risk assessment
- **User Management**: Role-based access control and authentication
- **Responsive Design**: Modern UI built with React and Tailwind CSS

### Technical Features
- **Microservices Architecture**: Scalable service-oriented design
- **Docker Deployment**: Complete containerization for easy deployment
- **Health Monitoring**: Built-in health checks and monitoring
- **Data Persistence**: MongoDB with backup and recovery
- **Caching**: Redis integration for improved performance
- **Load Balancing**: Nginx reverse proxy configuration
- **Security**: JWT authentication, input validation, and secure file handling

## 🏗️ Architecture

```
┌─────────────────┐    ┌─────────────────┐    ┌─────────────────┐
│   Frontend      │    │   Backend       │    │   ML Backend    │
│   (React)       │◄──►│   (Express.js)  │◄──►│   (Flask)       │
│   Port: 80      │    │   Port: 5000    │    │   Port: 8000    │
└─────────────────┘    └─────────────────┘    └─────────────────┘
         │                       │                       │
         ▼                       ▼                       ▼
┌─────────────────┐    ┌─────────────────┐    ┌─────────────────┐
│     Nginx       │    │    MongoDB      │    │     Redis       │
│  (Load Balancer)│    │   (Database)    │    │    (Cache)      │
│   Port: 443     │    │   Port: 27017   │    │   Port: 6379    │
└─────────────────┘    └─────────────────┘    └─────────────────┘
```

## 🛠️ Tech Stack

### Frontend
- **React 18** - Modern React with hooks and context
- **Tailwind CSS** - Utility-first CSS framework
- **Axios** - HTTP client for API communication
- **Socket.io Client** - Real-time communication
- **React Router** - Client-side routing
- **React Context** - State management

### Backend
- **Node.js** - JavaScript runtime
- **Express.js** - Web application framework
- **MongoDB** - NoSQL database
- **Mongoose** - MongoDB object modeling
- **Socket.io** - Real-time communication
- **JWT** - Authentication tokens
- **Multer** - File upload handling
- **Nodemailer** - Email notifications
- **Twilio** - SMS notifications

### ML Backend
- **Python 3.9+** - Programming language
- **Flask** - Web framework
- **TensorFlow** - Machine learning framework
- **scikit-learn** - Machine learning library
- **OpenCV** - Computer vision library
- **Pillow** - Image processing
- **Gunicorn** - WSGI HTTP server

### Infrastructure
- **Docker** - Containerization
- **Docker Compose** - Multi-container orchestration
- **Nginx** - Reverse proxy and load balancer
- **Redis** - In-memory data store
- **Git** - Version control

## � Quick Start

### Prerequisites
- Docker & Docker Compose
- Git
- 4GB+ RAM
- 10GB+ storage

### 1. Clone Repository
```bash
git clone <repository-url>
cd rockfall
```

### 2. Environment Setup
```bash
# Copy environment template
cp .env.docker.example .env.docker

# Edit configuration (required)
nano .env.docker
```

### 3. Deploy with Docker
```bash
# Linux/macOS
chmod +x docker/deploy.sh
./docker/deploy.sh up

# Windows
docker\deploy.bat up

# Or using Docker Compose directly
docker-compose --env-file .env.docker up -d
```

### 4. Access Application
- **Frontend**: http://localhost
- **API**: http://localhost:5000
- **ML API**: http://localhost:8000

## ⚙️ Configuration

### Required Environment Variables

```env
# Database
MONGODB_URI=mongodb://mongodb:27017/rockfall
MONGODB_USERNAME=your_username
MONGODB_PASSWORD=your_secure_password

# Authentication
JWT_SECRET=your_super_secure_jwt_secret

# Notifications
EMAIL_USER=your-email@gmail.com
EMAIL_PASS=your-app-password
TWILIO_ACCOUNT_SID=your_twilio_sid
TWILIO_AUTH_TOKEN=your_twilio_token

# ML Configuration
ML_BACKEND_URL=http://ml-backend:8000
```

See `.env.docker.example` for all available options.

## 🚢 Deployment

### Development
```bash
# Start all services
./docker/deploy.sh up

# View logs
./docker/deploy.sh logs

# Check health
./docker/deploy.sh health
```

### Production
```bash
# Build for production
./docker/deploy.sh build

# Start with production config
NODE_ENV=production ./docker/deploy.sh up

# Enable SSL (configure nginx.conf)
# Set up monitoring and backups
```

### Service Management
```bash
# Individual service control
./docker/deploy.sh logs backend
./docker/deploy.sh shell ml-backend
./docker/deploy.sh restart frontend

# Database backup/restore
./docker/deploy.sh backup
./docker/deploy.sh restore backup_file.gz

# Health monitoring
./docker/deploy.sh status
./docker/deploy.sh health
```

## 📊 API Documentation

### Authentication Endpoints
```
POST   /api/auth/register    # User registration
POST   /api/auth/login       # User login
POST   /api/auth/refresh     # Token refresh
DELETE /api/auth/logout      # User logout
```

### Image Analysis Endpoints
```
POST   /api/images/upload    # Upload image for analysis
GET    /api/images/history   # Get analysis history
GET    /api/images/:id       # Get specific analysis
DELETE /api/images/:id       # Delete analysis
```

### Alert Endpoints
```
GET    /api/alerts           # Get all alerts
POST   /api/alerts           # Create alert
PUT    /api/alerts/:id       # Update alert
DELETE /api/alerts/:id       # Delete alert
```

### ML Backend Endpoints
```
GET    /health               # Health check
POST   /api/v1/predict      # Image prediction
GET    /api/v1/models       # Available models
POST   /api/v1/train        # Train model (if enabled)
```

## 🔧 Development

### Local Development Setup
```bash
# Backend
cd server
npm install
npm run dev

# ML Backend
cd ml-backend
pip install -r requirements.txt
python app.py

# Frontend
cd client
npm install
npm start
```

### Adding New Features
1. **Backend**: Add routes in `server/routes/`, controllers in `server/controllers/`
2. **Frontend**: Add components in `client/src/components/`, pages in `client/src/pages/`
3. **ML**: Add models in `ml-backend/models/`, endpoints in `ml-backend/api/`

### Testing
```bash
# Run backend tests
cd server && npm test

# Run frontend tests
cd client && npm test

# Run ML backend tests
cd ml-backend && python -m pytest
```

## 📈 Monitoring

### Health Checks
- **Frontend**: `http://localhost/health`
- **Backend**: `http://localhost:5000/health`
- **ML Backend**: `http://localhost:8000/health`

### Logging
```bash
# View all logs
./docker/deploy.sh logs

# Service-specific logs
./docker/deploy.sh logs backend
./docker/deploy.sh logs ml-backend
```

### Metrics
```bash
# Resource usage
docker stats

# Service status
./docker/deploy.sh status
```

## 🔒 Security

### Authentication
- JWT-based authentication
- Refresh token support
- Role-based access control
- Session management

### Data Protection
- Input validation and sanitization
- File upload restrictions
- SQL injection prevention
- XSS protection

### Infrastructure Security
- Docker container isolation
- Network segmentation
- Environment variable protection
- HTTPS/SSL support

## 📋 Troubleshooting

### Common Issues

#### Services Won't Start
```bash
# Check logs
./docker/deploy.sh logs

# Verify configuration
docker-compose --env-file .env.docker config

# Restart services
./docker/deploy.sh restart
```

#### Database Connection Issues
```bash
# Check MongoDB
docker-compose exec mongodb mongosh

# Verify network
docker-compose exec backend ping mongodb
```

#### Performance Issues
```bash
# Check resources
docker stats

# Scale services
docker-compose up -d --scale backend=2
```

### Debug Mode
```env
# Enable debug logging
NODE_ENV=development
LOG_LEVEL=debug
FLASK_DEBUG=true
```

## 🤝 Contributing

### Development Workflow
1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Add tests
5. Submit a pull request

### Code Standards
- Use ESLint for JavaScript
- Use Black for Python
- Follow component naming conventions
- Write comprehensive tests
- Update documentation

## 📚 Documentation

### Additional Resources
- [API Documentation](./docs/API.md)
- [Deployment Guide](./docker/DEPLOYMENT.md)
- [Development Setup](./docs/DEVELOPMENT.md)
- [Architecture Overview](./docs/ARCHITECTURE.md)

## 📄 License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

## 🆘 Support

### Getting Help
1. Check the [Troubleshooting](#troubleshooting) section
2. Review service logs: `./docker/deploy.sh logs`
3. Verify configuration: `./docker/deploy.sh health`
4. Search existing issues in the repository
5. Create a new issue with detailed information

### Reporting Issues
When reporting issues, please include:
- Operating system and version
- Docker and Docker Compose versions
- Full error logs
- Steps to reproduce
- Expected vs actual behavior

---

**⚠️ Important**: This system is designed for geological monitoring and safety purposes. Ensure thorough testing and validation before deploying in critical or production environments where safety decisions depend on the system's output.

**🌟 Star this repository if you find it useful!**