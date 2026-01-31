const express = require('express');
const {
  createPrediction,
  getPredictions,
  getPrediction,
  updatePrediction,
  deletePrediction,
  uploadImageForPrediction,
  getPredictionStats,
  getPredictionsByLocation
} = require('../controllers/predictionController');
const { auth, authorize } = require('../middleware/auth');
const { uploadImage, handleUploadError } = require('../middleware/upload');

const router = express.Router();

// All routes require authentication
router.use(auth);

// Public routes (authenticated users)
router.get('/', getPredictions);
router.get('/stats', getPredictionStats);
router.get('/location/:lat/:lng', getPredictionsByLocation);
router.get('/:id', getPrediction);

// Upload image and create prediction
router.post('/upload', uploadImage, handleUploadError, uploadImageForPrediction);

// Create prediction manually
router.post('/', authorize('admin', 'operator'), createPrediction);

// Update prediction
router.put('/:id', authorize('admin', 'operator'), updatePrediction);

// Delete prediction (admin only)
router.delete('/:id', authorize('admin'), deletePrediction);

module.exports = router;