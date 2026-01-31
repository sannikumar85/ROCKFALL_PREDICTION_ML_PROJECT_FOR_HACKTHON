const express = require('express');
const {
  getDashboardStats,
  getRiskMap,
  getRecentActivity,
  getSystemHealth,
  getAlertsSummary,
  getPredictionsTrends,
  getSensorOverview
} = require('../controllers/dashboardController');
const { auth } = require('../middleware/auth');

const router = express.Router();

// All routes require authentication
router.use(auth);

// Dashboard data endpoints
router.get('/stats', getDashboardStats);
router.get('/risk-map', getRiskMap);
router.get('/activity', getRecentActivity);
router.get('/system-health', getSystemHealth);
router.get('/alerts-summary', getAlertsSummary);
router.get('/predictions-trends', getPredictionsTrends);
router.get('/sensors-overview', getSensorOverview);

module.exports = router;