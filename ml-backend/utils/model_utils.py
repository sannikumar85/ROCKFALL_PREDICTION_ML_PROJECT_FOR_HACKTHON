import os
import json
import joblib
import numpy as np
import tensorflow as tf
from typing import Dict, Any, List, Tuple
import logging
from datetime import datetime

logger = logging.getLogger(__name__)

class RockfallPredictor:
    """Main rockfall prediction model wrapper"""
    
    def __init__(self, model_name: str = None):
        self.model_name = model_name or os.getenv('DEFAULT_MODEL', 'rockfall_detector_v2')
        self.model = None
        self.model_info = {}
        self.confidence_threshold = float(os.getenv('MODEL_CONFIDENCE_THRESHOLD', 0.5))
        self.load_model()
    
    def load_model(self):
        """Load the trained model and its metadata"""
        try:
            model_path = os.path.join(os.getenv('MODEL_PATH', './models'), self.model_name)
            
            # Try loading TensorFlow model first
            if os.path.exists(f"{model_path}.h5"):
                self.model = tf.keras.models.load_model(f"{model_path}.h5")
                logger.info(f"Loaded TensorFlow model: {self.model_name}")
            elif os.path.exists(f"{model_path}.pkl"):
                self.model = joblib.load(f"{model_path}.pkl")
                logger.info(f"Loaded scikit-learn model: {self.model_name}")
            else:
                logger.warning(f"Model file not found: {model_path}")
                self._create_mock_model()
            
            # Load model metadata
            info_path = f"{model_path}_info.json"
            if os.path.exists(info_path):
                with open(info_path, 'r') as f:
                    self.model_info = json.load(f)
            else:
                self.model_info = self._get_default_model_info()
            
        except Exception as e:
            logger.error(f"Error loading model: {e}")
            self._create_mock_model()
    
    def _create_mock_model(self):
        """Create a mock model for demonstration purposes"""
        logger.info("Creating mock model for demonstration")
        
        # Try to import and use sophisticated mock model
        try:
            from models.mock_models import MockRockfallModel
            self.model = MockRockfallModel(self.model_name)
            self.model_info = self.model.get_info()
            logger.info("Advanced mock model created successfully")
        except ImportError as e:
            logger.warning(f"Could not import mock models: {e}")
            # Fallback to simple mock
            self.model = None  # Will be handled by predict method
            self.model_info = {
                'name': 'RockfallNet-v2 (Mock)',
                'version': '2.1.0',
                'accuracy': 0.92,
                'features': ['cracks', 'slope_angle', 'rock_type', 'weathering', 'vegetation'],
                'training_date': '2023-09-01',
                'description': 'Mock model for demonstration purposes'
            }
    
    def _get_default_model_info(self):
        """Get default model information"""
        return {
            'name': 'RockfallNet-v2',
            'version': '2.1.0',
            'accuracy': 0.92,
            'features': ['cracks', 'slope_angle', 'rock_type', 'weathering', 'vegetation'],
            'training_date': datetime.now().strftime('%Y-%m-%d'),
            'description': 'Deep learning model for rockfall risk prediction'
        }
    
    def predict(self, image_data: np.ndarray, metadata: Dict[str, Any] = None) -> Dict[str, Any]:
        """Make rockfall prediction from image data"""
        try:
            start_time = datetime.now()
            
            if self.model is None:
                # Use mock prediction for demonstration
                result = self._mock_prediction(image_data, metadata)
            else:
                # Use real model prediction
                result = self._real_prediction(image_data, metadata)
            
            # Calculate processing time
            processing_time = (datetime.now() - start_time).total_seconds() * 1000
            result['processing_time'] = processing_time
            result['model_info'] = self.model_info
            
            logger.info(f"Prediction completed in {processing_time:.2f}ms")
            return result
            
        except Exception as e:
            logger.error(f"Error in prediction: {e}")
            raise
    
    def _real_prediction(self, image_data: np.ndarray, metadata: Dict[str, Any]) -> Dict[str, Any]:
        """Make prediction using real trained model"""
        # Make prediction
        if hasattr(self.model, 'predict'):
            prediction = self.model.predict(image_data)
        else:
            raise ValueError("Model does not have predict method")
        
        # Process prediction results
        if len(prediction.shape) > 1:
            risk_prob = float(prediction[0][0])
        else:
            risk_prob = float(prediction[0])
        
        # Determine risk level based on probability
        if risk_prob < 0.3:
            risk_level = 'low'
        elif risk_prob < 0.6:
            risk_level = 'medium'
        elif risk_prob < 0.8:
            risk_level = 'high'
        else:
            risk_level = 'critical'
        
        # Calculate confidence (simplified)
        confidence = min(abs(risk_prob - 0.5) * 2, 1.0)
        
        return {
            'risk_level': risk_level,
            'probability': risk_prob,
            'confidence': confidence
        }
    
    def _mock_prediction(self, image_data: np.ndarray, metadata: Dict[str, Any]) -> Dict[str, Any]:
        """Generate mock prediction for demonstration"""
        # Use image features to make consistent predictions
        mean_intensity = float(np.mean(image_data))
        variance = float(np.var(image_data))
        
        # Create pseudo-random but consistent prediction based on image
        seed_value = int((mean_intensity + variance) * 1000) % 1000
        np.random.seed(seed_value)
        
        # Generate base probability
        base_prob = np.random.beta(2, 3)  # Skewed towards lower risk
        
        # Adjust based on metadata if provided
        if metadata:
            if metadata.get('elevation', 0) > 1000:
                base_prob += 0.1
            if metadata.get('slope_angle', 0) > 45:
                base_prob += 0.2
        
        # Ensure probability is in valid range
        probability = min(max(base_prob, 0.0), 1.0)
        
        # Determine risk level
        if probability < 0.3:
            risk_level = 'low'
            confidence = 0.7 + np.random.random() * 0.2
        elif probability < 0.6:
            risk_level = 'medium'
            confidence = 0.75 + np.random.random() * 0.15
        elif probability < 0.8:
            risk_level = 'high'
            confidence = 0.8 + np.random.random() * 0.15
        else:
            risk_level = 'critical'
            confidence = 0.85 + np.random.random() * 0.15
        
        # Generate time to failure for high risk cases
        time_to_failure = None
        if risk_level in ['high', 'critical']:
            hours = int(np.random.exponential(48))  # Average 48 hours
            time_to_failure = {
                'hours': hours,
                'range': {
                    'min': max(1, hours - 24),
                    'max': hours + 48
                }
            }
        
        # Generate affected area and volume estimates
        affected_area = int(np.random.lognormal(5, 1))  # Log-normal distribution
        volume_estimate = int(affected_area * np.random.uniform(0.1, 0.5))
        
        return {
            'risk_level': risk_level,
            'probability': float(probability),
            'confidence': float(confidence),
            'time_to_failure': time_to_failure,
            'affected_area': affected_area,
            'volume_estimate': volume_estimate,
            'crack_detection': self._generate_crack_detection(),
            'rock_type': self._generate_rock_type(),
            'vegetation': self._generate_vegetation_analysis(),
            'water_signs': self._generate_water_signs()
        }
    
    def _generate_crack_detection(self) -> Dict[str, Any]:
        """Generate mock crack detection results"""
        detected = np.random.random() > 0.4
        if not detected:
            return {
                'detected': False,
                'count': 0,
                'total_length': 0,
                'average_width': 0,
                'locations': []
            }
        
        count = int(np.random.poisson(2) + 1)
        locations = []
        total_length = 0
        
        for i in range(count):
            length = np.random.exponential(50)
            width = np.random.exponential(2)
            x = int(np.random.uniform(0, 500))
            y = int(np.random.uniform(0, 500))
            
            locations.append({
                'x': x,
                'y': y,
                'width': float(width),
                'length': float(length)
            })
            total_length += length
        
        return {
            'detected': True,
            'count': count,
            'total_length': float(total_length),
            'average_width': float(np.mean([loc['width'] for loc in locations])),
            'locations': locations
        }
    
    def _generate_rock_type(self) -> Dict[str, Any]:
        """Generate mock rock type classification"""
        rock_types = ['Sandstone', 'Limestone', 'Shale', 'Granite', 'Quartzite']
        weathering_degrees = ['fresh', 'slightly', 'moderately', 'highly', 'completely']
        
        return {
            'primary': np.random.choice(rock_types),
            'secondary': np.random.choice(rock_types),
            'weathering_degree': np.random.choice(weathering_degrees)
        }
    
    def _generate_vegetation_analysis(self) -> Dict[str, Any]:
        """Generate mock vegetation analysis"""
        vegetation_types = ['Sparse shrubs', 'Dense vegetation', 'Grass', 'Trees', 'None']
        
        return {
            'coverage': int(np.random.uniform(0, 100)),
            'type': np.random.choice(vegetation_types)
        }
    
    def _generate_water_signs(self) -> Dict[str, Any]:
        """Generate mock water signs detection"""
        detected = np.random.random() > 0.7
        if not detected:
            return {'detected': False}
        
        water_types = ['seepage', 'standing water', 'flow marks', 'staining']
        return {
            'detected': True,
            'type': np.random.choice(water_types),
            'extent': float(np.random.uniform(0.1, 10.0))
        }

class ModelManager:
    """Manage multiple ML models"""
    
    def __init__(self):
        self.models = {}
        self.default_model = os.getenv('DEFAULT_MODEL', 'rockfall_detector_v2')
        self.load_all_models()
    
    def load_all_models(self):
        """Load all available models"""
        model_dir = os.getenv('MODEL_PATH', './models')
        if not os.path.exists(model_dir):
            logger.warning(f"Model directory not found: {model_dir}")
            return
        
        # Load default model
        self.models[self.default_model] = RockfallPredictor(self.default_model)
        
        logger.info(f"Loaded {len(self.models)} models")
    
    def get_model(self, model_name: str = None) -> RockfallPredictor:
        """Get a specific model or the default one"""
        if model_name is None:
            model_name = self.default_model
        
        if model_name not in self.models:
            logger.warning(f"Model {model_name} not found, using default")
            model_name = self.default_model
        
        return self.models[model_name]
    
    def list_models(self) -> List[Dict[str, Any]]:
        """List all available models"""
        models_info = []
        for name, model in self.models.items():
            models_info.append({
                'name': name,
                'info': model.model_info,
                'is_default': name == self.default_model
            })
        return models_info

# Global model manager instance
model_manager = ModelManager()