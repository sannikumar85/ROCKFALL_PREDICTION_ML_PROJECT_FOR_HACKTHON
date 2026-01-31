import os
import cv2
import numpy as np
from PIL import Image, ImageEnhance
import logging
import json
from typing import Tuple, Dict, Any, List

logger = logging.getLogger(__name__)

class ImageProcessor:
    """Image preprocessing utilities for rockfall analysis"""
    
    def __init__(self):
        self.max_size = int(os.getenv('IMAGE_MAX_SIZE', 2048))
        self.quality = int(os.getenv('IMAGE_QUALITY', 85))
        self.allowed_extensions = os.getenv('ALLOWED_EXTENSIONS', 'jpg,jpeg,png,gif,webp').split(',')
    
    def validate_image(self, file_path: str) -> bool:
        """Validate image file format and size"""
        try:
            with Image.open(file_path) as img:
                # Check file extension
                file_ext = os.path.splitext(file_path)[1].lower().lstrip('.')
                if file_ext not in self.allowed_extensions:
                    return False
                
                # Check image size
                if img.size[0] > self.max_size or img.size[1] > self.max_size:
                    logger.warning(f"Image size {img.size} exceeds maximum {self.max_size}")
                
                return True
        except Exception as e:
            logger.error(f"Error validating image: {e}")
            return False
    
    def preprocess_image(self, file_path: str, target_size: Tuple[int, int] = (512, 512)) -> np.ndarray:
        """Preprocess image for ML model input"""
        try:
            # Load image
            image = cv2.imread(file_path)
            if image is None:
                raise ValueError("Could not load image")
            
            # Convert BGR to RGB
            image = cv2.cvtColor(image, cv2.COLOR_BGR2RGB)
            
            # Resize while maintaining aspect ratio
            image = self._resize_with_aspect_ratio(image, target_size)
            
            # Normalize pixel values to [0, 1]
            image = image.astype(np.float32) / 255.0
            
            # Add batch dimension
            image = np.expand_dims(image, axis=0)
            
            logger.info(f"Preprocessed image shape: {image.shape}")
            return image
            
        except Exception as e:
            logger.error(f"Error preprocessing image: {e}")
            raise
    
    def _resize_with_aspect_ratio(self, image: np.ndarray, target_size: Tuple[int, int]) -> np.ndarray:
        """Resize image while maintaining aspect ratio"""
        h, w = image.shape[:2]
        target_w, target_h = target_size
        
        # Calculate scaling factor
        scale = min(target_w / w, target_h / h)
        
        # Calculate new dimensions
        new_w = int(w * scale)
        new_h = int(h * scale)
        
        # Resize image
        resized = cv2.resize(image, (new_w, new_h), interpolation=cv2.INTER_AREA)
        
        # Create padded image
        padded = np.zeros((target_h, target_w, 3), dtype=np.uint8)
        
        # Calculate padding
        pad_x = (target_w - new_w) // 2
        pad_y = (target_h - new_h) // 2
        
        # Place resized image in center
        padded[pad_y:pad_y + new_h, pad_x:pad_x + new_w] = resized
        
        return padded
    
    def enhance_image(self, file_path: str) -> str:
        """Apply image enhancements for better analysis"""
        try:
            with Image.open(file_path) as img:
                # Convert to RGB if necessary
                if img.mode != 'RGB':
                    img = img.convert('RGB')
                
                # Apply enhancements
                enhancer = ImageEnhance.Contrast(img)
                img = enhancer.enhance(1.2)  # Increase contrast by 20%
                
                enhancer = ImageEnhance.Sharpness(img)
                img = enhancer.enhance(1.1)  # Increase sharpness by 10%
                
                # Save enhanced image
                enhanced_path = file_path.replace('.', '_enhanced.')
                img.save(enhanced_path, quality=self.quality)
                
                return enhanced_path
                
        except Exception as e:
            logger.error(f"Error enhancing image: {e}")
            return file_path
    
    def extract_features(self, image_path: str) -> Dict[str, Any]:
        """Extract basic image features for analysis"""
        try:
            image = cv2.imread(image_path)
            if image is None:
                raise ValueError("Could not load image")
            
            features = {}
            
            # Basic image properties
            features['dimensions'] = image.shape
            features['channels'] = image.shape[2] if len(image.shape) > 2 else 1
            
            # Color analysis
            if len(image.shape) == 3:
                # Convert to different color spaces
                hsv = cv2.cvtColor(image, cv2.COLOR_BGR2HSV)
                lab = cv2.cvtColor(image, cv2.COLOR_BGR2LAB)
                
                # Mean colors
                features['mean_bgr'] = np.mean(image, axis=(0, 1)).tolist()
                features['mean_hsv'] = np.mean(hsv, axis=(0, 1)).tolist()
                features['mean_lab'] = np.mean(lab, axis=(0, 1)).tolist()
                
                # Color variance
                features['var_bgr'] = np.var(image, axis=(0, 1)).tolist()
            
            # Texture analysis using Canny edge detection
            gray = cv2.cvtColor(image, cv2.COLOR_BGR2GRAY)
            edges = cv2.Canny(gray, 50, 150)
            features['edge_density'] = np.sum(edges > 0) / (edges.shape[0] * edges.shape[1])
            
            # Brightness and contrast
            features['brightness'] = float(np.mean(gray))
            features['contrast'] = float(np.std(gray))
            
            # Histogram features
            hist = cv2.calcHist([gray], [0], None, [256], [0, 256])
            features['histogram_entropy'] = float(-np.sum(hist * np.log(hist + 1e-10)))
            
            logger.info(f"Extracted features: {list(features.keys())}")
            return features
            
        except Exception as e:
            logger.error(f"Error extracting features: {e}")
            return {}
    
    def detect_cracks(self, image_path: str) -> Dict[str, Any]:
        """Simple crack detection using edge detection and morphology"""
        try:
            image = cv2.imread(image_path, cv2.IMREAD_GRAYSCALE)
            if image is None:
                raise ValueError("Could not load image")
            
            # Apply Gaussian blur to reduce noise
            blurred = cv2.GaussianBlur(image, (5, 5), 0)
            
            # Apply edge detection
            edges = cv2.Canny(blurred, 50, 150)
            
            # Morphological operations to connect nearby edges
            kernel = np.ones((3, 3), np.uint8)
            edges = cv2.morphologyEx(edges, cv2.MORPH_CLOSE, kernel)
            
            # Find contours (potential cracks)
            contours, _ = cv2.findContours(edges, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
            
            # Analyze contours
            cracks = []
            total_length = 0
            
            for contour in contours:
                # Filter small contours
                if cv2.contourArea(contour) < 50:
                    continue
                
                # Calculate contour properties
                length = cv2.arcLength(contour, False)
                area = cv2.contourArea(contour)
                
                if length > 20:  # Minimum crack length
                    # Get bounding box
                    x, y, w, h = cv2.boundingRect(contour)
                    
                    # Estimate width (area / length)
                    width = area / length if length > 0 else 0
                    
                    cracks.append({
                        'x': int(x),
                        'y': int(y),
                        'width': float(width),
                        'length': float(length)
                    })
                    
                    total_length += length
            
            result = {
                'detected': len(cracks) > 0,
                'count': len(cracks),
                'total_length': float(total_length),
                'average_width': float(np.mean([c['width'] for c in cracks])) if cracks else 0,
                'locations': cracks
            }
            
            logger.info(f"Crack detection result: {len(cracks)} cracks found")
            return result
            
        except Exception as e:
            logger.error(f"Error in crack detection: {e}")
            return {
                'detected': False,
                'count': 0,
                'total_length': 0,
                'average_width': 0,
                'locations': []
            }

def save_processed_image(image: np.ndarray, output_path: str) -> bool:
    """Save processed image to disk"""
    try:
        # Convert from float32 [0,1] to uint8 [0,255] if needed
        if image.dtype == np.float32 and np.max(image) <= 1.0:
            image = (image * 255).astype(np.uint8)
        
        # Remove batch dimension if present
        if len(image.shape) == 4:
            image = image[0]
        
        # Convert RGB to BGR for OpenCV
        if len(image.shape) == 3 and image.shape[2] == 3:
            image = cv2.cvtColor(image, cv2.COLOR_RGB2BGR)
        
        # Save image
        success = cv2.imwrite(output_path, image)
        
        if success:
            logger.info(f"Saved processed image to {output_path}")
        else:
            logger.error(f"Failed to save image to {output_path}")
        
        return success
        
    except Exception as e:
        logger.error(f"Error saving processed image: {e}")
        return False