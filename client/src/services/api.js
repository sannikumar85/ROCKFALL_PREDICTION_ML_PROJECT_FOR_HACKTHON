import axios from 'axios';

const API_BASE_URL = process.env.REACT_APP_SERVER_URL || 'http://localhost:5000';

class ApiService {
  constructor() {
    this.api = axios.create({
      baseURL: `${API_BASE_URL}/api`,
      timeout: 30000,
      headers: {
        'Content-Type': 'application/json'
      }
    });

    this.setupInterceptors();
  }

  setupInterceptors() {
    // Request interceptor
    this.api.interceptors.request.use(
      (config) => {
        const token = localStorage.getItem('token');
        if (token) {
          config.headers.Authorization = `Bearer ${token}`;
        }
        return config;
      },
      (error) => Promise.reject(error)
    );

    // Response interceptor
    this.api.interceptors.response.use(
      (response) => response.data,
      (error) => {
        if (error.response?.status === 401) {
          localStorage.removeItem('token');
          window.location.href = '/login';
        }
        return Promise.reject(error);
      }
    );
  }

  setToken(token) {
    if (token) {
      this.api.defaults.headers.Authorization = `Bearer ${token}`;
    } else {
      delete this.api.defaults.headers.Authorization;
    }
  }

  // Auth methods
  async login(credentials) {
    return this.api.post('/auth/login', credentials);
  }

  async register(userData) {
    return this.api.post('/auth/register', userData);
  }

  async getCurrentUser() {
    return this.api.get('/auth/me');
  }

  async updateProfile(userData) {
    return this.api.put('/auth/profile', userData);
  }

  async changePassword(passwordData) {
    return this.api.put('/auth/password', passwordData);
  }

  // Image upload and analysis
  async uploadImage(file, options = {}) {
    const formData = new FormData();
    formData.append('image', file);
    
    if (options.description) {
      formData.append('description', options.description);
    }
    
    if (options.location) {
      formData.append('location', JSON.stringify(options.location));
    }

    return this.api.post('/images/upload', formData, {
      headers: {
        'Content-Type': 'multipart/form-data'
      },
      onUploadProgress: options.onProgress
    });
  }

  async getUploadHistory(params = {}) {
    const queryString = new URLSearchParams(params).toString();
    return this.api.get(`/images/history${queryString ? `?${queryString}` : ''}`);
  }

  async getImageById(id) {
    return this.api.get(`/images/${id}`);
  }

  async deleteImage(id) {
    return this.api.delete(`/images/${id}`);
  }

  // Predictions and results
  async getPredictionResults(params = {}) {
    const queryString = new URLSearchParams(params).toString();
    return this.api.get(`/predictions${queryString ? `?${queryString}` : ''}`);
  }

  async getPredictionById(id) {
    return this.api.get(`/predictions/${id}`);
  }

  async reprocessImage(imageId) {
    return this.api.post(`/predictions/reprocess/${imageId}`);
  }

  // Alerts and notifications
  async getAlerts(params = {}) {
    const queryString = new URLSearchParams(params).toString();
    return this.api.get(`/alerts${queryString ? `?${queryString}` : ''}`);
  }

  async markAlertAsRead(id) {
    return this.api.put(`/alerts/${id}/read`);
  }

  async getAlertSettings() {
    return this.api.get('/alerts/settings');
  }

  async updateAlertSettings(settings) {
    return this.api.put('/alerts/settings', settings);
  }

  // Dashboard and statistics
  async getDashboardStats(timeframe = '7d') {
    return this.api.get(`/dashboard/stats?timeframe=${timeframe}`);
  }

  async getActivityLog(params = {}) {
    const queryString = new URLSearchParams(params).toString();
    return this.api.get(`/dashboard/activity${queryString ? `?${queryString}` : ''}`);
  }

  // ML Backend health check
  async checkMLBackendHealth() {
    return this.api.get('/ml/health');
  }

  // Generic API call method
  async apiCall(method, url, data = null, config = {}) {
    return this.api[method](url, data, config);
  }
}

export const api = new ApiService();
export default api;