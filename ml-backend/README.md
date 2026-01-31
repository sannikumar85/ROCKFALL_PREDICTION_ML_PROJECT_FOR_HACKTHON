# Rockfall Detection ML Backend

AI-powered rockfall risk assessment API built with Flask, TensorFlow, and OpenCV.

## Overview

This ML backend provides intelligent rockfall detection and risk assessment capabilities for the MERN stack dashboard. It processes uploaded images, performs advanced computer vision analysis, and returns detailed risk assessments.

## Features

- **Image-based Risk Assessment**: Upload images for AI-powered rockfall risk analysis
- **Real-time Processing**: Fast inference with optimized models
- **Crack Detection**: Advanced computer vision for structural crack identification
- **Batch Processing**: Support for multiple image analysis
- **Feature Extraction**: Comprehensive geological and visual feature analysis
- **RESTful API**: Clean HTTP API with JSON responses
- **Rate Limiting**: Built-in request throttling for production use
- **Health Monitoring**: System status and model performance tracking

## API Endpoints

### Health & Status
- `GET /api/health` - Basic health check
- `GET /api/health/detailed` - Detailed system information
- `GET /api/health/models` - Model status and performance metrics
- `GET /api/info` - API information and capabilities

### Model Management
- `GET /api/models` - List all available models
- `GET /api/models/:name` - Get specific model information
- `POST /api/models/:name/reload` - Reload a specific model

### Prediction & Analysis
- `POST /api/predict` - Main rockfall risk prediction
- `POST /api/predict/batch` - Batch prediction for multiple images
- `POST /api/predict/analyze` - Detailed image analysis and feature extraction

## Installation & Setup

### Prerequisites
- Python 3.8+
- Virtual environment (recommended)

### Quick Start

1. **Clone and Navigate**
```bash
cd ml-backend
```

2. **Create Virtual Environment**
```bash
python -m venv venv
# Windows
venv\Scripts\activate
# Linux/Mac
source venv/bin/activate
```

3. **Install Dependencies**
```bash
pip install -r requirements.txt
```

4. **Environment Configuration**
```bash
cp .env.example .env
# Edit .env with your configuration
```

5. **Run the Server**
```bash
python app.py
```

Server will start on http://localhost:8000

## Environment Variables

Copy `.env.example` to `.env` and configure:

```bash
# Server Configuration
PORT=8000
FLASK_ENV=development
FLASK_DEBUG=True

# API Configuration
API_TITLE=Rockfall Detection API
API_VERSION=1.0.0
API_DESCRIPTION=AI-powered rockfall risk assessment API

# File Upload Settings
MAX_CONTENT_LENGTH=16777216  # 16MB
ALLOWED_EXTENSIONS=jpg,jpeg,png,gif,webp
MAX_BATCH_SIZE=10

# Directories
UPLOAD_FOLDER=./uploads
TEMP_FOLDER=./temp
MODELS_FOLDER=./models
LOGS_FOLDER=./logs

# Model Settings
DEFAULT_MODEL=rockfall_detector_v2
MODEL_CACHE_SIZE=3
PREDICTION_TIMEOUT=30

# Redis Configuration (Optional)
REDIS_URL=redis://localhost:6379/0
REDIS_CACHE_TTL=3600

# Logging
LOG_LEVEL=INFO
LOG_FORMAT=json
LOG_FILE=ml_backend.log

# Performance
MAX_WORKERS=4
PRELOAD_MODELS=True
GPU_ENABLED=False
```

## API Usage Examples

### Basic Risk Prediction
```bash
curl -X POST http://localhost:8000/api/predict \
  -F "image=@/path/to/rock_face.jpg" \
  -F "latitude=46.5197" \
  -F "longitude=8.0226" \
  -F "elevation=2500"
```

Response:
```json
{
  "success": true,
  "data": {
    "risk_level": "HIGH",
    "confidence": 0.87,
    "probability": 0.82,
    "processing_time": 1.23,
    "crack_detection": {
      "cracks_found": true,
      "crack_count": 3,
      "total_length": 15.4,
      "max_width": 2.1
    },
    "time_to_failure": "2-5 days",
    "affected_area": 125.3,
    "volume_estimate": 45.7
  }
}
```

### Health Check
```bash
curl http://localhost:8000/api/health
```

Response:
```json
{
  "success": true,
  "status": "healthy",
  "timestamp": "2024-01-10T10:30:00Z",
  "uptime": 3600,
  "models_loaded": true
}
```

### Model Information
```bash
curl http://localhost:8000/api/models/rockfall_detector_v2
```

Response:
```json
{
  "success": true,
  "data": {
    "name": "rockfall_detector_v2",
    "version": "2.1.0",
    "type": "CNN",
    "accuracy": 0.94,
    "last_trained": "2024-01-01",
    "input_shape": [224, 224, 3],
    "classes": ["low_risk", "medium_risk", "high_risk", "critical"]
  }
}
```

## Risk Levels

The API returns risk assessments in four categories:

- **LOW**: Minimal risk, routine monitoring recommended
- **MEDIUM**: Moderate risk, increased monitoring advised
- **HIGH**: Significant risk, immediate attention required
- **CRITICAL**: Imminent danger, evacuation may be necessary

## Response Format

All API responses follow this structure:

```json
{
  "success": true/false,
  "data": { ... },        // Success data
  "error": "...",         // Error message (if success: false)
  "timestamp": "...",     // ISO timestamp
  "request_id": "..."     // Unique request identifier
}
```

## Error Handling

The API returns appropriate HTTP status codes:

- `200` - Success
- `400` - Bad request (invalid input)
- `413` - File too large
- `429` - Rate limit exceeded
- `500` - Internal server error

## Model Information

### Supported Models

1. **rockfall_detector_v2** (Primary)
   - Deep CNN for risk classification
   - Input: 224x224 RGB images
   - Accuracy: 94%

2. **crack_detection**
   - Computer vision for crack identification
   - Real-time structural analysis
   - Sub-millimeter precision

3. **rock_type_classifier**
   - Geological classification
   - Material property assessment
   - 15 rock type categories

### Model Loading

Models are automatically loaded on startup. To reload:

```bash
curl -X POST http://localhost:8000/api/models/rockfall_detector_v2/reload
```

## Performance Optimization

### Production Settings

For production deployment:

1. **Enable GPU acceleration** (if available):
   ```bash
   GPU_ENABLED=True
   ```

2. **Preload models**:
   ```bash
   PRELOAD_MODELS=True
   ```

3. **Configure workers**:
   ```bash
   MAX_WORKERS=8
   ```

4. **Enable Redis caching**:
   ```bash
   REDIS_URL=redis://localhost:6379/0
   ```

### Memory Management

- Models are cached in memory for fast inference
- Automatic cleanup of temporary files
- Configurable cache size limits

## Security

- Input validation and sanitization
- File type restrictions
- Size limits for uploads
- Rate limiting protection
- CORS configuration

## Logging

Comprehensive logging for monitoring and debugging:

- Request/response logging
- Performance metrics
- Error tracking
- Model performance logs

Logs are written to both console and file (configurable).

## Integration

This ML backend is designed to work with the Node.js Express backend:

1. **Image Upload Flow**:
   - Frontend → Express Backend → ML Backend
   - Results cached and stored in MongoDB

2. **Real-time Updates**:
   - ML predictions trigger Socket.io events
   - Dashboard receives instant notifications

3. **Alert System**:
   - High/Critical risks trigger automated alerts
   - Email and SMS notifications sent via Express backend

## Development

### Adding New Models

1. Place model files in `./models/` directory
2. Update model configuration in `.env`
3. Implement model wrapper in `utils/model_utils.py`
4. Add endpoint in `api/models.py`

### Testing

```bash
# Install dev dependencies
pip install -r requirements-dev.txt

# Run tests
pytest tests/

# Coverage report
pytest --cov=.
```

## Docker Deployment

```dockerfile
FROM python:3.9-slim
WORKDIR /app
COPY requirements.txt .
RUN pip install -r requirements.txt
COPY . .
EXPOSE 8000
CMD ["python", "app.py"]
```

## Monitoring

Health endpoints provide monitoring data:

- System resource usage
- Model performance metrics
- Request statistics
- Error rates

Integrate with monitoring tools like Prometheus, Grafana, or New Relic.

## Support

For issues and questions:

1. Check the logs in `./logs/`
2. Verify model files are present
3. Ensure all dependencies are installed
4. Check environment configuration

## License

This project is part of the open-source rockfall detection system.