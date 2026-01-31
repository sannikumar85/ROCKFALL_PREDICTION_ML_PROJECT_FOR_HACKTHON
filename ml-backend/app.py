import os
import logging
from flask import Flask, request, jsonify
from flask_cors import CORS
from flask_limiter import Limiter
from flask_limiter.util import get_remote_address
from dotenv import load_dotenv
import time
import traceback

# Load environment variables
load_dotenv()

# Import API routes
from api.predict import predict_bp
from api.health import health_bp
from api.models import models_bp

# Import utilities
from utils.logger import setup_logger

def create_app():
    """Create and configure Flask application"""
    app = Flask(__name__)
    
    # Configuration
    app.config['UPLOAD_FOLDER'] = os.getenv('UPLOAD_FOLDER', './uploads')
    app.config['MAX_CONTENT_LENGTH'] = int(os.getenv('MAX_CONTENT_LENGTH', 16 * 1024 * 1024))  # 16MB
    app.config['SECRET_KEY'] = os.urandom(24)
    
    # Enable CORS
    CORS(app, origins=['http://localhost:3000', 'http://localhost:5000'])
    
    # Rate limiting
    limiter = Limiter(
        app,
        key_func=get_remote_address,
        default_limits=["1000 per hour"]
    )
    
    # Setup logging
    setup_logger()
    logger = logging.getLogger(__name__)
    
    # Create upload directories
    os.makedirs(app.config['UPLOAD_FOLDER'], exist_ok=True)
    os.makedirs(os.getenv('TEMP_FOLDER', './temp'), exist_ok=True)
    
    # Register blueprints
    app.register_blueprint(predict_bp, url_prefix='/api')
    app.register_blueprint(health_bp, url_prefix='/api')
    app.register_blueprint(models_bp, url_prefix='/api')
    
    # Global error handlers
    @app.errorhandler(400)
    def bad_request(error):
        return jsonify({
            'success': False,
            'error': 'Bad request',
            'message': str(error.description)
        }), 400
    
    @app.errorhandler(404)
    def not_found(error):
        return jsonify({
            'success': False,
            'error': 'Not found',
            'message': 'The requested resource was not found'
        }), 404
    
    @app.errorhandler(413)
    def request_entity_too_large(error):
        return jsonify({
            'success': False,
            'error': 'File too large',
            'message': 'The uploaded file exceeds the maximum size limit'
        }), 413
    
    @app.errorhandler(500)
    def internal_error(error):
        logger.error(f"Internal server error: {error}")
        logger.error(f"Traceback: {traceback.format_exc()}")
        return jsonify({
            'success': False,
            'error': 'Internal server error',
            'message': 'An unexpected error occurred'
        }), 500
    
    # Request logging middleware
    @app.before_request
    def log_request_info():
        logger.info(f"Request: {request.method} {request.url}")
        request.start_time = time.time()
    
    @app.after_request
    def log_response_info(response):
        if hasattr(request, 'start_time'):
            duration = time.time() - request.start_time
            logger.info(f"Response: {response.status_code} - Duration: {duration:.3f}s")
        return response
    
    # Root endpoint
    @app.route('/')
    def index():
        return jsonify({
            'success': True,
            'message': 'Rockfall Detection ML API',
            'version': os.getenv('API_VERSION', '1.0.0'),
            'description': os.getenv('API_DESCRIPTION', 'AI-powered rockfall risk assessment API'),
            'endpoints': {
                'health': '/api/health',
                'predict': '/api/predict',
                'models': '/api/models'
            }
        })
    
    # API info endpoint
    @app.route('/api/info')
    def api_info():
        return jsonify({
            'success': True,
            'api': {
                'title': os.getenv('API_TITLE', 'Rockfall Detection API'),
                'version': os.getenv('API_VERSION', '1.0.0'),
                'description': os.getenv('API_DESCRIPTION', 'AI-powered rockfall risk assessment API'),
                'environment': os.getenv('FLASK_ENV', 'development')
            },
            'capabilities': {
                'image_formats': os.getenv('ALLOWED_EXTENSIONS', 'jpg,jpeg,png,gif,webp').split(','),
                'max_image_size': f"{app.config['MAX_CONTENT_LENGTH'] // (1024*1024)}MB",
                'models': ['rockfall_detector_v2', 'crack_detection', 'rock_type_classifier']
            }
        })
    
    logger.info("Flask ML Backend application initialized successfully")
    return app

if __name__ == '__main__':
    app = create_app()
    port = int(os.getenv('PORT', 8000))
    debug = os.getenv('FLASK_DEBUG', 'False').lower() == 'true'
    
    print(f"🚀 Starting Rockfall ML Backend on port {port}")
    print(f"🌐 Environment: {os.getenv('FLASK_ENV', 'development')}")
    print(f"🔧 Debug mode: {debug}")
    
    app.run(
        host='0.0.0.0',
        port=port,
        debug=debug,
        threaded=True
    )