export const RISK_LEVELS = {
  LOW: 'low',
  MEDIUM: 'medium',
  HIGH: 'high',
  CRITICAL: 'critical'
};

export const ALERT_TYPES = {
  SUCCESS: 'success',
  INFO: 'info',
  WARNING: 'warning',
  ERROR: 'error',
  DANGER: 'danger'
};

export const IMAGE_FORMATS = {
  JPEG: 'image/jpeg',
  JPG: 'image/jpg',
  PNG: 'image/png',
  WEBP: 'image/webp'
};

export const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10MB

export const API_ENDPOINTS = {
  AUTH: {
    LOGIN: '/auth/login',
    REGISTER: '/auth/register',
    ME: '/auth/me',
    PROFILE: '/auth/profile',
    PASSWORD: '/auth/password'
  },
  IMAGES: {
    UPLOAD: '/images/upload',
    HISTORY: '/images/history',
    BY_ID: '/images',
    DELETE: '/images'
  },
  PREDICTIONS: {
    LIST: '/predictions',
    BY_ID: '/predictions',
    REPROCESS: '/predictions/reprocess'
  },
  ALERTS: {
    LIST: '/alerts',
    READ: '/alerts',
    SETTINGS: '/alerts/settings'
  },
  DASHBOARD: {
    STATS: '/dashboard/stats',
    ACTIVITY: '/dashboard/activity'
  },
  ML: {
    HEALTH: '/ml/health'
  }
};

export const SOCKET_EVENTS = {
  CONNECT: 'connect',
  DISCONNECT: 'disconnect',
  PREDICTION_RESULT: 'prediction_result',
  PROCESSING_STATUS: 'processing_status',
  SYSTEM_ALERT: 'system_alert',
  ERROR: 'error'
};

export const ROUTES = {
  HOME: '/',
  LOGIN: '/login',
  REGISTER: '/register',
  DASHBOARD: '/dashboard',
  UPLOAD: '/upload',
  HISTORY: '/history',
  ALERTS: '/alerts',
  SETTINGS: '/settings',
  PROFILE: '/profile'
};

export const CHART_COLORS = {
  LOW: '#10B981',     // green-500
  MEDIUM: '#F59E0B',  // yellow-500  
  HIGH: '#F97316',    // orange-500
  CRITICAL: '#EF4444' // red-500
};

export const NOTIFICATION_DURATION = {
  SHORT: 3000,
  MEDIUM: 5000,
  LONG: 8000
};

export const PAGINATION_DEFAULTS = {
  PAGE_SIZE: 20,
  MAX_PAGE_SIZE: 100
};

export const DATE_FORMATS = {
  DISPLAY: 'MMM dd, yyyy HH:mm',
  ISO: 'yyyy-MM-dd\'T\'HH:mm:ss.SSSxxx',
  SHORT: 'MMM dd',
  TIME_ONLY: 'HH:mm'
};