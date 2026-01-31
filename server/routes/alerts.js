const express = require('express');
const {
  getAlerts,
  getAlert,
  createAlert,
  updateAlert,
  deleteAlert,
  acknowledgeAlert,
  resolveAlert,
  escalateAlert,
  getAlertStats,
  getUserAlerts
} = require('../controllers/alertController');
const { auth, authorize } = require('../middleware/auth');

const router = express.Router();

// All routes require authentication
router.use(auth);

// User routes
router.get('/my-alerts', getUserAlerts);
router.put('/:id/acknowledge', acknowledgeAlert);
router.get('/', getAlerts);
router.get('/stats', getAlertStats);
router.get('/:id', getAlert);

// Operator and admin routes
router.post('/', authorize('admin', 'operator'), createAlert);
router.put('/:id/resolve', authorize('admin', 'operator'), resolveAlert);
router.put('/:id/escalate', authorize('admin', 'operator'), escalateAlert);
router.put('/:id', authorize('admin', 'operator'), updateAlert);

// Admin only routes
router.delete('/:id', authorize('admin'), deleteAlert);

module.exports = router;