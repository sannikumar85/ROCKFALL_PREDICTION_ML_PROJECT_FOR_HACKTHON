const express = require('express');
const {
  getSensors,
  getSensor,
  createSensor,
  updateSensor,
  deleteSensor,
  getSensorData,
  addSensorData,
  getSensorStatus,
  updateSensorStatus,
  getSensorStats,
  getMaintenanceSchedule
} = require('../controllers/sensorController');
const { auth, authorize } = require('../middleware/auth');

const router = express.Router();

// All routes require authentication
router.use(auth);

// Public routes (authenticated users)
router.get('/', getSensors);
router.get('/stats', getSensorStats);
router.get('/maintenance', getMaintenanceSchedule);
router.get('/:id', getSensor);
router.get('/:id/data', getSensorData);
router.get('/:id/status', getSensorStatus);

// Operator and admin routes
router.post('/', authorize('admin', 'operator'), createSensor);
router.put('/:id', authorize('admin', 'operator'), updateSensor);
router.put('/:id/status', authorize('admin', 'operator'), updateSensorStatus);
router.post('/:id/data', authorize('admin', 'operator'), addSensorData);

// Admin only routes
router.delete('/:id', authorize('admin'), deleteSensor);

module.exports = router;