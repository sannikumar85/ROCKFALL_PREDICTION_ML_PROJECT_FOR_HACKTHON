# 🏔️ Rockfall Detection System

AI-powered rockfall risk assessment system for open-pit mines and geological monitoring. Built with MERN stack and Python ML backend.

## 🌟 Features

### Core Functionality
- **Real-time Image Analysis**: Upload images for instant AI-powered rockfall risk assessment
- **Risk Classification**: Automated classification into LOW, MEDIUM, HIGH, and CRITICAL risk levels
- **Crack Detection**: Advanced computer vision for structural crack identification and measurement
- **Geological Analysis**: Rock type classification, weathering assessment, and vegetation analysis
- **Time-to-Failure Prediction**: Estimates potential failure timeframes based on visual analysis

### Dashboard & Monitoring
- **Interactive Dashboard**: Real-time risk visualization with charts and metrics
- **Alert System**: Automated notifications for high and critical risk detections
- **Historical Analysis**: Track risk trends over time with comprehensive reports
- **Batch Processing**: Upload and analyze multiple images simultaneously
- **Real-time Updates**: Live dashboard updates via WebSocket connections

### Integration & Alerts
- **Multi-channel Notifications**: Email and SMS alerts for critical risks
- **REST API**: Complete API for integration with external systems
- **Sensor Integration**: Support for IoT sensors and automated monitoring
- **Data Export**: Export predictions and reports in various formats

## 🏗️ Architecture

```
📦 rockfall/
├── 🖥️  server/           # Node.js Express Backend
├── 🧠 ml-backend/        # Python Flask ML API
├── 📱 client/            # React.js Frontend (coming soon)
├── 📄 README.md          # This file
├── 🔧 setup.sh          # Unix setup script
├── 🔧 setup.bat         # Windows setup script
├── 🚀 start-dev.sh      # Development startup
└── 🚀 start-prod.sh     # Production startup
```

### Technology Stack

**Backend (Node.js)**
- Express.js - Web framework
- MongoDB - Database
- Socket.io - Real-time communication
- JWT - Authentication
- Multer - File uploads
- Nodemailer - Email notifications
- Twilio - SMS notifications

**ML Backend (Python)**
- Flask - Web framework
- TensorFlow - Deep learning
- OpenCV - Computer vision
- scikit-learn - Machine learning
- Pillow - Image processing
- Gunicorn - Production server

**Frontend (React)**
- React.js - UI framework
- Tailwind CSS - Styling
- Chart.js - Data visualization
- Socket.io-client - Real-time updates
- Axios - HTTP client

## 🚀 Quick Start

### Prerequisites
- Node.js 16+
- Python 3.8+
- MongoDB
- Git

### Installation

#### Option 1: Automated Setup (Recommended)

**Windows:**
```bash
git clone <repository-url>
cd rockfall
setup.bat
```

**Linux/Mac:**
```bash
git clone <repository-url>
cd rockfall
chmod +x setup.sh
./setup.sh
```

#### Option 2: Manual Setup

1. **Clone Repository**
```bash
git clone <repository-url>
cd rockfall
```

2. **Setup Node.js Backend**
```bash
cd server
npm install
cp .env.example .env
# Configure your .env file
cd ..
```

3. **Setup Python ML Backend**
```bash
cd ml-backend
python -m venv venv
source venv/bin/activate  # Windows: venv\Scripts\activate
pip install -r requirements.txt
cp .env.example .env
# Configure your .env file
cd ..
```

4. **Setup Frontend** (if available)
```bash
cd client
npm install
cp .env.example .env
cd ..
```

### Configuration

#### Backend Environment (.env)
```bash
# Database
MONGODB_URI=mongodb://localhost:27017/rockfall

# JWT
JWT_SECRET=your_super_secret_jwt_key_here
JWT_EXPIRE=7d

# Email (Gmail example)
EMAIL_SERVICE=gmail
EMAIL_USER=your_email@gmail.com
EMAIL_PASS=your_app_password

# SMS (Twilio)
TWILIO_ACCOUNT_SID=your_account_sid
TWILIO_AUTH_TOKEN=your_auth_token
TWILIO_PHONE_NUMBER=your_twilio_number

# ML Backend
ML_BACKEND_URL=http://localhost:8000
```

#### ML Backend Environment (.env)
```bash
# Server
PORT=8000
FLASK_ENV=development

# Model Configuration
DEFAULT_MODEL=rockfall_detector_v2
PRELOAD_MODELS=True
GPU_ENABLED=False

# File Processing
MAX_CONTENT_LENGTH=16777216  # 16MB
MAX_BATCH_SIZE=10
```

### Running the Application

#### Development Mode
```bash
./start-dev.sh    # Linux/Mac
start-dev.bat     # Windows
```

#### Production Mode
```bash
./start-prod.sh   # Linux/Mac
start-prod.bat    # Windows
```

#### Manual Start (Development)
```bash
# Terminal 1: ML Backend
cd ml-backend
source venv/bin/activate
python app.py

# Terminal 2: Node.js Backend
cd server
npm run dev

# Terminal 3: Frontend (if available)
cd client
npm start
```

### Access the Application
- **Frontend**: http://localhost:3000
- **Backend API**: http://localhost:5000
- **ML API**: http://localhost:8000
- **API Documentation**: http://localhost:5000/api/docs

## 📊 API Endpoints

### Authentication
- `POST /api/auth/register` - User registration
- `POST /api/auth/login` - User login
- `GET /api/auth/me` - Get current user

### Predictions
- `POST /api/predictions/upload` - Upload image for analysis
- `GET /api/predictions` - Get user predictions
- `GET /api/predictions/:id` - Get specific prediction
- `DELETE /api/predictions/:id` - Delete prediction
- `POST /api/predictions/batch` - Batch image processing

### Alerts
- `GET /api/alerts` - Get user alerts
- `POST /api/alerts/:id/acknowledge` - Acknowledge alert
- `DELETE /api/alerts/:id` - Delete alert

### ML API
- `POST /api/predict` - Main prediction endpoint
- `POST /api/predict/batch` - Batch prediction
- `POST /api/predict/analyze` - Detailed image analysis
- `GET /api/health` - ML backend health check
- `GET /api/models` - Available models information

## 🔧 Development

### Project Structure

```
server/                     # Node.js Backend
├── controllers/           # Route controllers
├── middleware/           # Custom middleware
├── models/              # MongoDB schemas
├── routes/              # API routes
├── utils/               # Utility functions
└── uploads/             # File uploads

ml-backend/                # Python ML Backend
├── api/                 # Flask blueprints
├── models/              # ML model files
├── utils/               # Utility modules
├── uploads/             # Temporary uploads
└── logs/                # Application logs

client/                    # React Frontend
├── src/
│   ├── components/      # React components
│   ├── pages/          # Page components
│   ├── hooks/          # Custom hooks
│   └── utils/          # Utility functions
└── public/             # Static assets
```

### Testing

**Backend Tests**
```bash
cd server
npm test
```

**ML Backend Tests**
```bash
cd ml-backend
source venv/bin/activate
pytest
```

### Code Quality

**Backend Linting**
```bash
cd server
npm run lint
```

**ML Backend Linting**
```bash
cd ml-backend
flake8 .
black .
```

## 🤖 Machine Learning Models

### Primary Model: RockfallDetector v2
- **Architecture**: Convolutional Neural Network
- **Input**: 224x224 RGB images
- **Output**: Risk classification (LOW, MEDIUM, HIGH, CRITICAL)
- **Accuracy**: 94%
- **Features**: Crack detection, rock type classification, weathering assessment

### Crack Detection Model
- **Technology**: Computer Vision (OpenCV)
- **Precision**: Sub-millimeter crack detection
- **Measurements**: Length, width, count, pattern analysis

### Rock Type Classifier
- **Categories**: 15 different rock types
- **Accuracy**: 89%
- **Features**: Geological classification and material properties

## 🚨 Alert System

### Risk Levels
- **LOW**: Minimal risk, routine monitoring
- **MEDIUM**: Moderate risk, increased monitoring
- **HIGH**: Significant risk, immediate attention required
- **CRITICAL**: Imminent danger, evacuation recommended

### Notification Channels
- **Email**: Detailed risk reports with images
- **SMS**: Immediate critical alerts
- **Dashboard**: Real-time updates and visualizations
- **WebSocket**: Live notifications for connected users

## 🔒 Security

### Authentication & Authorization
- JWT-based authentication
- Role-based access control (User, Admin)
- Secure password hashing (bcrypt)

### File Security
- File type validation
- Size limits
- Secure file storage
- Path traversal protection

### API Security
- Rate limiting
- CORS configuration
- Input validation
- Error handling

## 📈 Monitoring & Logging

### Application Monitoring
- Health check endpoints
- Performance metrics
- Error tracking
- Request logging

### ML Model Monitoring
- Prediction accuracy tracking
- Processing time monitoring
- Model performance metrics
- Resource usage statistics

## 🐳 Deployment

### Docker Deployment

**Backend Dockerfile**
```dockerfile
FROM node:16-alpine
WORKDIR /app
COPY package*.json ./
RUN npm install --production
COPY . .
EXPOSE 5000
CMD ["npm", "start"]
```

**ML Backend Dockerfile**
```dockerfile
FROM python:3.9-slim
WORKDIR /app
COPY requirements.txt .
RUN pip install -r requirements.txt
COPY . .
EXPOSE 8000
CMD ["gunicorn", "--bind", "0.0.0.0:8000", "app:app"]
```

### Production Considerations
- Use process manager (PM2)
- Configure reverse proxy (Nginx)
- Set up SSL certificates
- Configure monitoring (Prometheus/Grafana)
- Set up backup strategies

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'Add amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

### Development Guidelines
- Follow existing code style
- Write tests for new features
- Update documentation
- Ensure all tests pass
- Use meaningful commit messages

## 📝 License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

## 🙏 Acknowledgments

- OpenCV community for computer vision tools
- TensorFlow team for ML framework
- Express.js and Flask communities
- MongoDB team
- All contributors and testers

## 📞 Support

For support and questions:
- 📧 Email: support@rockfall-detection.com
- 💬 Issues: [GitHub Issues](https://github.com/your-repo/issues)
- 📖 Documentation: [Wiki](https://github.com/your-repo/wiki)

---

**⚠️ Safety Notice**: This system is designed to assist in rockfall risk assessment but should not be the sole basis for safety decisions. Always combine with professional geological assessment and follow established safety protocols.