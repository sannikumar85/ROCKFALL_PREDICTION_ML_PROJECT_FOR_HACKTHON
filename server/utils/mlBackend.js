const axios = require('axios');
const FormData = require('form-data');
const fs = require('fs');
const path = require('path');

class MLBackendService {
    constructor() {
        this.baseURL = process.env.ML_BACKEND_URL || 'http://localhost:8000';
        this.timeout = parseInt(process.env.ML_REQUEST_TIMEOUT) || 30000;
        this.maxRetries = parseInt(process.env.ML_MAX_RETRIES) || 3;
        
        // Create axios instance with default config
        this.client = axios.create({
            baseURL: this.baseURL,
            timeout: this.timeout,
            headers: {
                'User-Agent': 'Rockfall-Backend/1.0.0'
            }
        });
        
        // Setup request interceptors
        this.setupInterceptors();
    }
    
    setupInterceptors() {
        // Request interceptor for logging
        this.client.interceptors.request.use(
            (config) => {
                console.log(`ML API Request: ${config.method?.toUpperCase()} ${config.url}`);
                return config;
            },
            (error) => {
                console.error('ML API Request Error:', error);
                return Promise.reject(error);
            }
        );
        
        // Response interceptor for error handling
        this.client.interceptors.response.use(
            (response) => {
                console.log(`ML API Response: ${response.status} - ${response.config.url}`);
                return response;
            },
            async (error) => {
                const { config: originalRequest } = error;
                
                // Retry logic for failed requests
                if (error.response?.status >= 500 && originalRequest.retryCount < this.maxRetries) {
                    originalRequest.retryCount = (originalRequest.retryCount || 0) + 1;
                    console.log(`Retrying ML API request (${originalRequest.retryCount}/${this.maxRetries})`);
                    
                    // Exponential backoff
                    const delay = Math.pow(2, originalRequest.retryCount) * 1000;
                    await new Promise(resolve => setTimeout(resolve, delay));
                    
                    return this.client(originalRequest);
                }
                
                console.error('ML API Error:', error.response?.data || error.message);
                return Promise.reject(error);
            }
        );
    }
    
    /**
     * Check ML backend health status
     */
    async checkHealth() {
        try {
            const response = await this.client.get('/api/health');
            return {
                success: true,
                data: response.data
            };
        } catch (error) {
            return {
                success: false,
                error: error.response?.data?.error || error.message
            };
        }
    }
    
    /**
     * Get detailed system information
     */
    async getSystemInfo() {
        try {
            const response = await this.client.get('/api/health/detailed');
            return {
                success: true,
                data: response.data
            };
        } catch (error) {
            return {
                success: false,
                error: error.response?.data?.error || error.message
            };
        }
    }
    
    /**
     * Get available models information
     */
    async getModels() {
        try {
            const response = await this.client.get('/api/models');
            return {
                success: true,
                data: response.data
            };
        } catch (error) {
            return {
                success: false,
                error: error.response?.data?.error || error.message
            };
        }
    }
    
    /**
     * Get specific model information
     */
    async getModelInfo(modelName) {
        try {
            const response = await this.client.get(`/api/models/${modelName}`);
            return {
                success: true,
                data: response.data
            };
        } catch (error) {
            return {
                success: false,
                error: error.response?.data?.error || error.message
            };
        }
    }
    
    /**
     * Make rockfall prediction from image file
     */
    async predictRockfall(imagePath, options = {}) {
        try {
            if (!fs.existsSync(imagePath)) {
                throw new Error(`Image file not found: ${imagePath}`);
            }
            
            const form = new FormData();
            form.append('image', fs.createReadStream(imagePath));
            
            // Add optional parameters
            if (options.predictionId) {
                form.append('prediction_id', options.predictionId);
            }
            if (options.latitude) {
                form.append('latitude', options.latitude.toString());
            }
            if (options.longitude) {
                form.append('longitude', options.longitude.toString());
            }
            if (options.elevation) {
                form.append('elevation', options.elevation.toString());
            }
            if (options.model) {
                form.append('model', options.model);
            }
            
            const response = await this.client.post('/api/predict', form, {
                headers: {
                    ...form.getHeaders()
                }
            });
            
            return {
                success: true,
                data: response.data.data
            };
        } catch (error) {
            return {
                success: false,
                error: error.response?.data?.error || error.message
            };
        }
    }
    
    /**
     * Make predictions for multiple images (batch processing)
     */
    async predictBatch(imagePaths, options = {}) {
        try {
            const form = new FormData();
            
            // Validate all image files exist
            for (const imagePath of imagePaths) {
                if (!fs.existsSync(imagePath)) {
                    throw new Error(`Image file not found: ${imagePath}`);
                }
                form.append('images', fs.createReadStream(imagePath));
            }
            
            const response = await this.client.post('/api/predict/batch', form, {
                headers: {
                    ...form.getHeaders()
                }
            });
            
            return {
                success: true,
                data: response.data.data
            };
        } catch (error) {
            return {
                success: false,
                error: error.response?.data?.error || error.message
            };
        }
    }
    
    /**
     * Analyze image for detailed features and crack detection
     */
    async analyzeImage(imagePath) {
        try {
            if (!fs.existsSync(imagePath)) {
                throw new Error(`Image file not found: ${imagePath}`);
            }
            
            const form = new FormData();
            form.append('image', fs.createReadStream(imagePath));
            
            const response = await this.client.post('/api/predict/analyze', form, {
                headers: {
                    ...form.getHeaders()
                }
            });
            
            return {
                success: true,
                data: response.data.data
            };
        } catch (error) {
            return {
                success: false,
                error: error.response?.data?.error || error.message
            };
        }
    }
    
    /**
     * Process image from buffer (for direct upload handling)
     */
    async predictFromBuffer(imageBuffer, filename, options = {}) {
        try {
            const form = new FormData();
            form.append('image', imageBuffer, {
                filename: filename,
                contentType: this.getContentType(filename)
            });
            
            // Add optional parameters
            if (options.predictionId) {
                form.append('prediction_id', options.predictionId);
            }
            if (options.latitude) {
                form.append('latitude', options.latitude.toString());
            }
            if (options.longitude) {
                form.append('longitude', options.longitude.toString());
            }
            if (options.elevation) {
                form.append('elevation', options.elevation.toString());
            }
            if (options.model) {
                form.append('model', options.model);
            }
            
            const response = await this.client.post('/api/predict', form, {
                headers: {
                    ...form.getHeaders()
                }
            });
            
            return {
                success: true,
                data: response.data.data
            };
        } catch (error) {
            return {
                success: false,
                error: error.response?.data?.error || error.message
            };
        }
    }
    
    /**
     * Get content type from filename
     */
    getContentType(filename) {
        const ext = path.extname(filename).toLowerCase();
        const mimeTypes = {
            '.jpg': 'image/jpeg',
            '.jpeg': 'image/jpeg',
            '.png': 'image/png',
            '.gif': 'image/gif',
            '.webp': 'image/webp'
        };
        return mimeTypes[ext] || 'application/octet-stream';
    }
    
    /**
     * Reload a specific model
     */
    async reloadModel(modelName) {
        try {
            const response = await this.client.post(`/api/models/${modelName}/reload`);
            return {
                success: true,
                data: response.data
            };
        } catch (error) {
            return {
                success: false,
                error: error.response?.data?.error || error.message
            };
        }
    }
    
    /**
     * Test ML backend connection
     */
    async testConnection() {
        try {
            const response = await this.client.get('/api/info');
            return {
                success: true,
                connected: true,
                info: response.data
            };
        } catch (error) {
            return {
                success: false,
                connected: false,
                error: error.message
            };
        }
    }
    
    /**
     * Get prediction statistics
     */
    async getStats() {
        try {
            const response = await this.client.get('/api/health/detailed');
            return {
                success: true,
                data: {
                    uptime: response.data.data?.uptime,
                    predictions_processed: response.data.data?.predictions_processed,
                    average_processing_time: response.data.data?.average_processing_time,
                    models_loaded: response.data.data?.models_loaded
                }
            };
        } catch (error) {
            return {
                success: false,
                error: error.response?.data?.error || error.message
            };
        }
    }
}

// Create singleton instance
const mlBackendService = new MLBackendService();

module.exports = mlBackendService;