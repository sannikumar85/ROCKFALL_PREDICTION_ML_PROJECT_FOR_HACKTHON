from flask import Blueprint, jsonify, request
import os
import logging
from datetime import datetime

models_bp = Blueprint('models', __name__)
logger = logging.getLogger(__name__)

@models_bp.route('/models', methods=['GET'])
def list_models():
    """List all available models"""
    try:
        from utils.model_utils import model_manager
        models = model_manager.list_models()
        
        return jsonify({
            'success': True,
            'data': {
                'models': models,
                'count': len(models),
                'default_model': model_manager.default_model
            }
        })
        
    except Exception as e:
        logger.error(f"Error listing models: {e}")
        return jsonify({
            'success': False,
            'error': str(e)
        }), 500

@models_bp.route('/models/<model_name>', methods=['GET'])
def get_model_info(model_name):
    """Get information about a specific model"""
    try:
        from utils.model_utils import model_manager
        model = model_manager.get_model(model_name)
        
        if model is None:
            return jsonify({
                'success': False,
                'error': 'Model not found'
            }), 404
        
        return jsonify({
            'success': True,
            'data': {
                'name': model_name,
                'info': model.model_info,
                'confidence_threshold': model.confidence_threshold,
                'is_loaded': model.model is not None
            }
        })
        
    except Exception as e:
        logger.error(f"Error getting model info: {e}")
        return jsonify({
            'success': False,
            'error': str(e)
        }), 500

@models_bp.route('/models/capabilities', methods=['GET'])
def get_model_capabilities():
    """Get ML backend capabilities"""
    try:
        capabilities = {
            'supported_formats': ['jpg', 'jpeg', 'png', 'gif', 'webp'],
            'max_image_size': int(os.getenv('IMAGE_MAX_SIZE', 2048)),
            'features': [
                'rockfall_risk_assessment',
                'crack_detection',
                'rock_type_classification',
                'vegetation_analysis',
                'water_signs_detection'
            ],
            'risk_levels': ['low', 'medium', 'high', 'critical'],
            'prediction_types': [
                'image_based_prediction',
                'sensor_data_analysis',
                'multi_modal_assessment'
            ],
            'real_time_processing': True,
            'batch_processing': False,
            'confidence_scoring': True
        }
        
        return jsonify({
            'success': True,
            'data': capabilities
        })
        
    except Exception as e:
        logger.error(f"Error getting capabilities: {e}")
        return jsonify({
            'success': False,
            'error': str(e)
        }), 500