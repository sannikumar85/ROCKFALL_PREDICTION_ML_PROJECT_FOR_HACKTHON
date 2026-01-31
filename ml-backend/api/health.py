from flask import Blueprint, jsonify
import os
import psutil
import logging
from datetime import datetime

health_bp = Blueprint('health', __name__)
logger = logging.getLogger(__name__)

@health_bp.route('/health', methods=['GET'])
def health_check():
    """Health check endpoint"""
    try:
        # System information
        memory_info = psutil.virtual_memory()
        disk_info = psutil.disk_usage('/')
        
        health_data = {
            'status': 'healthy',
            'timestamp': datetime.now().isoformat(),
            'version': os.getenv('API_VERSION', '1.0.0'),
            'environment': os.getenv('FLASK_ENV', 'development'),
            'system': {
                'memory': {
                    'total': memory_info.total,
                    'available': memory_info.available,
                    'used_percent': memory_info.percent
                },
                'disk': {
                    'total': disk_info.total,
                    'free': disk_info.free,
                    'used_percent': (disk_info.used / disk_info.total) * 100
                },
                'cpu_percent': psutil.cpu_percent(interval=1)
            },
            'services': {
                'ml_backend': 'running',
                'model_loader': 'ready'
            }
        }
        
        # Check if models are loaded
        try:
            from utils.model_utils import model_manager
            models = model_manager.list_models()
            health_data['models'] = {
                'count': len(models),
                'loaded': [m['name'] for m in models]
            }
        except Exception as e:
            health_data['models'] = {
                'status': 'error',
                'error': str(e)
            }
        
        # Check upload directory
        upload_dir = os.getenv('UPLOAD_FOLDER', './uploads')
        health_data['storage'] = {
            'upload_dir': upload_dir,
            'writable': os.access(upload_dir, os.W_OK) if os.path.exists(upload_dir) else False
        }
        
        return jsonify({
            'success': True,
            'data': health_data
        })
        
    except Exception as e:
        logger.error(f"Health check error: {e}")
        return jsonify({
            'success': False,
            'status': 'unhealthy',
            'error': str(e),
            'timestamp': datetime.now().isoformat()
        }), 500

@health_bp.route('/health/simple', methods=['GET'])
def simple_health():
    """Simple health check endpoint"""
    return jsonify({
        'success': True,
        'status': 'ok',
        'timestamp': datetime.now().isoformat()
    })

@health_bp.route('/health/ready', methods=['GET'])
def readiness_check():
    """Readiness check for container orchestration"""
    try:
        # Check if models are loaded
        from utils.model_utils import model_manager
        models = model_manager.list_models()
        
        if len(models) == 0:
            return jsonify({
                'success': False,
                'status': 'not_ready',
                'reason': 'No models loaded'
            }), 503
        
        # Check upload directory
        upload_dir = os.getenv('UPLOAD_FOLDER', './uploads')
        if not os.path.exists(upload_dir):
            return jsonify({
                'success': False,
                'status': 'not_ready',
                'reason': 'Upload directory not accessible'
            }), 503
        
        return jsonify({
            'success': True,
            'status': 'ready',
            'models_count': len(models),
            'timestamp': datetime.now().isoformat()
        })
        
    except Exception as e:
        logger.error(f"Readiness check error: {e}")
        return jsonify({
            'success': False,
            'status': 'not_ready',
            'error': str(e)
        }), 503

@health_bp.route('/health/live', methods=['GET'])
def liveness_check():
    """Liveness check for container orchestration"""
    return jsonify({
        'success': True,
        'status': 'alive',
        'timestamp': datetime.now().isoformat()
    })