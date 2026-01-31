from flask import Blueprint, request, jsonify
import os
import tempfile
import logging
from datetime import datetime
from werkzeug.utils import secure_filename

predict_bp = Blueprint('predict', __name__)
logger = logging.getLogger(__name__)

ALLOWED_EXTENSIONS = {'png', 'jpg', 'jpeg', 'gif', 'webp'}

def allowed_file(filename):
    """Check if file extension is allowed"""
    return '.' in filename and \
           filename.rsplit('.', 1)[1].lower() in ALLOWED_EXTENSIONS

@predict_bp.route('/predict', methods=['POST'])
def predict_rockfall():
    """Main prediction endpoint for rockfall risk assessment"""
    try:
        # Check if image file is present
        if 'image' not in request.files:
            return jsonify({
                'success': False,
                'error': 'No image file provided'
            }), 400
        
        file = request.files['image']
        if file.filename == '':
            return jsonify({
                'success': False,
                'error': 'No file selected'
            }), 400
        
        if not allowed_file(file.filename):
            return jsonify({
                'success': False,
                'error': f'File type not allowed. Supported formats: {", ".join(ALLOWED_EXTENSIONS)}'
            }), 400
        
        # Get additional parameters
        prediction_id = request.form.get('prediction_id')
        latitude = request.form.get('latitude')
        longitude = request.form.get('longitude')
        elevation = request.form.get('elevation')
        model_name = request.form.get('model', None)
        
        # Save uploaded file temporarily
        filename = secure_filename(file.filename)
        temp_dir = tempfile.gettempdir()
        temp_path = os.path.join(temp_dir, f"temp_{datetime.now().timestamp()}_{filename}")
        file.save(temp_path)
        
        try:
            # Process the image
            from utils.image_processing import ImageProcessor
            from utils.model_utils import model_manager
            
            processor = ImageProcessor()
            
            # Validate image
            if not processor.validate_image(temp_path):
                return jsonify({
                    'success': False,
                    'error': 'Invalid image file'
                }), 400
            
            # Extract basic features
            features = processor.extract_features(temp_path)
            
            # Detect cracks
            crack_detection = processor.detect_cracks(temp_path)
            
            # Preprocess for ML model
            processed_image = processor.preprocess_image(temp_path)
            
            # Prepare metadata
            metadata = {}
            if latitude and longitude:
                metadata['coordinates'] = {
                    'latitude': float(latitude),
                    'longitude': float(longitude)
                }
            if elevation:
                metadata['elevation'] = float(elevation)
            
            # Get model and make prediction
            model = model_manager.get_model(model_name)
            prediction_result = model.predict(processed_image, metadata)
            
            # Combine results
            result = {
                'prediction_id': prediction_id,
                'timestamp': datetime.now().isoformat(),
                'risk_level': prediction_result['risk_level'],
                'confidence': prediction_result['confidence'],
                'probability': prediction_result['probability'],
                'processing_time': prediction_result['processing_time'],
                'model_info': prediction_result['model_info'],
                'crack_detection': crack_detection,
                'rock_type': prediction_result.get('rock_type', {}),
                'vegetation': prediction_result.get('vegetation', {}),
                'water_signs': prediction_result.get('water_signs', {}),
                'time_to_failure': prediction_result.get('time_to_failure'),
                'affected_area': prediction_result.get('affected_area'),
                'volume_estimate': prediction_result.get('volume_estimate'),
                'image_features': {
                    'dimensions': features.get('dimensions'),
                    'brightness': features.get('brightness'),
                    'contrast': features.get('contrast'),
                    'edge_density': features.get('edge_density')
                }
            }
            
            # Clean up temporary file
            if os.path.exists(temp_path):
                os.remove(temp_path)
            
            logger.info(f"Prediction completed for {filename}: {result['risk_level']} risk")
            
            return jsonify({
                'success': True,
                'data': result
            })
            
        except Exception as e:
            # Clean up temporary file on error
            if os.path.exists(temp_path):
                os.remove(temp_path)
            raise e
            
    except Exception as e:
        logger.error(f"Prediction error: {e}")
        return jsonify({
            'success': False,
            'error': str(e)
        }), 500

@predict_bp.route('/predict/batch', methods=['POST'])
def predict_batch():
    """Batch prediction endpoint for multiple images"""
    try:
        if 'images' not in request.files:
            return jsonify({
                'success': False,
                'error': 'No image files provided'
            }), 400
        
        files = request.files.getlist('images')
        if not files or all(file.filename == '' for file in files):
            return jsonify({
                'success': False,
                'error': 'No files selected'
            }), 400
        
        # Limit batch size
        max_batch_size = int(os.getenv('MAX_BATCH_SIZE', 10))
        if len(files) > max_batch_size:
            return jsonify({
                'success': False,
                'error': f'Batch size exceeds maximum allowed ({max_batch_size})'
            }), 400
        
        results = []
        from utils.image_processing import ImageProcessor
        from utils.model_utils import model_manager
        
        processor = ImageProcessor()
        model = model_manager.get_model()
        
        for i, file in enumerate(files):
            if not allowed_file(file.filename):
                results.append({
                    'index': i,
                    'filename': file.filename,
                    'success': False,
                    'error': 'File type not allowed'
                })
                continue
            
            try:
                # Save temporary file
                filename = secure_filename(file.filename)
                temp_dir = tempfile.gettempdir()
                temp_path = os.path.join(temp_dir, f"batch_{i}_{datetime.now().timestamp()}_{filename}")
                file.save(temp_path)
                
                # Process image
                if not processor.validate_image(temp_path):
                    results.append({
                        'index': i,
                        'filename': filename,
                        'success': False,
                        'error': 'Invalid image file'
                    })
                    continue
                
                # Make prediction
                processed_image = processor.preprocess_image(temp_path)
                prediction_result = model.predict(processed_image)
                
                results.append({
                    'index': i,
                    'filename': filename,
                    'success': True,
                    'risk_level': prediction_result['risk_level'],
                    'confidence': prediction_result['confidence'],
                    'probability': prediction_result['probability']
                })
                
                # Clean up
                if os.path.exists(temp_path):
                    os.remove(temp_path)
                    
            except Exception as e:
                results.append({
                    'index': i,
                    'filename': file.filename,
                    'success': False,
                    'error': str(e)
                })
                
                # Clean up on error
                if 'temp_path' in locals() and os.path.exists(temp_path):
                    os.remove(temp_path)
        
        return jsonify({
            'success': True,
            'data': {
                'results': results,
                'processed_count': sum(1 for r in results if r['success']),
                'failed_count': sum(1 for r in results if not r['success']),
                'total_count': len(results)
            }
        })
        
    except Exception as e:
        logger.error(f"Batch prediction error: {e}")
        return jsonify({
            'success': False,
            'error': str(e)
        }), 500

@predict_bp.route('/predict/analyze', methods=['POST'])
def analyze_image():
    """Image analysis endpoint for detailed feature extraction"""
    try:
        if 'image' not in request.files:
            return jsonify({
                'success': False,
                'error': 'No image file provided'
            }), 400
        
        file = request.files['image']
        if file.filename == '' or not allowed_file(file.filename):
            return jsonify({
                'success': False,
                'error': 'Invalid file'
            }), 400
        
        # Save temporary file
        filename = secure_filename(file.filename)
        temp_dir = tempfile.gettempdir()
        temp_path = os.path.join(temp_dir, f"analyze_{datetime.now().timestamp()}_{filename}")
        file.save(temp_path)
        
        try:
            from utils.image_processing import ImageProcessor
            processor = ImageProcessor()
            
            # Extract comprehensive features
            features = processor.extract_features(temp_path)
            crack_detection = processor.detect_cracks(temp_path)
            
            # Enhanced image (optional)
            enhanced_path = processor.enhance_image(temp_path)
            enhanced_available = enhanced_path != temp_path
            
            result = {
                'filename': filename,
                'timestamp': datetime.now().isoformat(),
                'features': features,
                'crack_detection': crack_detection,
                'enhanced_available': enhanced_available
            }
            
            # Clean up
            if os.path.exists(temp_path):
                os.remove(temp_path)
            if enhanced_available and os.path.exists(enhanced_path):
                os.remove(enhanced_path)
            
            return jsonify({
                'success': True,
                'data': result
            })
            
        except Exception as e:
            # Clean up on error
            if os.path.exists(temp_path):
                os.remove(temp_path)
            raise e
            
    except Exception as e:
        logger.error(f"Image analysis error: {e}")
        return jsonify({
            'success': False,
            'error': str(e)
        }), 500