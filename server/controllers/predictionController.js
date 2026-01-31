const axios = require('axios');
const path = require('path');
const fs = require('fs');
const Prediction = require('../models/Prediction');
const Alert = require('../models/Alert');
const { asyncHandler } = require('../middleware/errorHandler');
const { emitNewPrediction, broadcastAlert, broadcastPrediction } = require('../utils/socketHandlers');
const mlBackend = require('../utils/mlBackend');
const { sendEmail } = require('../utils/email');
const { sendSMS } = require('../utils/sms');

// @desc    Upload image and create prediction
// @route   POST /api/predictions/upload
// @access  Private
const uploadImageForPrediction = asyncHandler(async (req, res) => {
  if (!req.file) {
    return res.status(400).json({
      success: false,
      message: 'No image file uploaded'
    });
  }

  const {
    locationName,
    latitude,
    longitude,
    elevation,
    slopeAngle,
    slopeAspect,
    notes,
    tags
  } = req.body;

  // Create prediction record
  const prediction = new Prediction({
    imageUrl: `/uploads/images/${req.file.filename}`,
    originalFileName: req.file.originalname,
    fileSize: req.file.size,
    mimeType: req.file.mimetype,
    uploadedBy: req.user.id,
    location: {
      name: locationName,
      coordinates: {
        latitude: parseFloat(latitude) || undefined,
        longitude: parseFloat(longitude) || undefined
      },
      elevation: parseFloat(elevation) || undefined,
      slope: {
        angle: parseFloat(slopeAngle) || undefined,
        aspect: slopeAspect
      }
    },
    notes,
    tags: tags ? tags.split(',').map(tag => tag.trim()) : [],
    status: 'processing'
  });

  await prediction.save();

  try {
    // Send image to ML backend for processing
    const mlBackendUrl = process.env.ML_BACKEND_URL || 'http://localhost:8000';
    const imagePath = path.join(__dirname, '../uploads/images', req.file.filename);
    
    // Create form data for ML backend
    const FormData = require('form-data');
    const formData = new FormData();
    formData.append('image', fs.createReadStream(imagePath));
    formData.append('prediction_id', prediction._id.toString());
    
    // Optional: include location data for better prediction
    if (latitude && longitude) {
      formData.append('latitude', latitude);
      formData.append('longitude', longitude);
    }
    if (elevation) {
      formData.append('elevation', elevation);
    }

    const mlResponse = await axios.post(`${mlBackendUrl}/api/predict`, formData, {
      headers: {
        ...formData.getHeaders(),
        'Content-Type': 'multipart/form-data'
      },
      timeout: 60000 // 60 seconds timeout
    });

    const mlResults = mlResponse.data;

    // Update prediction with ML results
    prediction.prediction = {
      riskLevel: mlResults.risk_level,
      confidence: mlResults.confidence,
      probability: mlResults.probability,
      timeToFailure: mlResults.time_to_failure ? {
        hours: mlResults.time_to_failure.hours,
        range: mlResults.time_to_failure.range
      } : undefined,
      affectedArea: mlResults.affected_area,
      volumeEstimate: mlResults.volume_estimate
    };

    prediction.features = {
      crackDetection: mlResults.crack_detection || {},
      rockType: mlResults.rock_type || {},
      vegetation: mlResults.vegetation || {},
      waterSigns: mlResults.water_signs || {}
    };

    prediction.mlModelInfo = {
      modelName: mlResults.model_info.name,
      modelVersion: mlResults.model_info.version,
      processingTime: mlResults.processing_time,
      accuracy: mlResults.model_info.accuracy,
      features: mlResults.model_info.features
    };

    prediction.status = 'completed';
    
    await prediction.save();

    // Emit real-time update
    const io = req.app.get('io');
    if (io) {
      emitNewPrediction(io, prediction);
    }

    // Populate user info for response
    await prediction.populate('uploadedBy', 'firstName lastName');

    res.status(201).json({
      success: true,
      message: 'Image processed successfully',
      data: {
        prediction
      }
    });

  } catch (mlError) {
    console.error('ML Backend Error:', mlError.response?.data || mlError.message);
    
    // Update prediction status to failed
    prediction.status = 'failed';
    prediction.notes = `ML processing failed: ${mlError.response?.data?.error || mlError.message}`;
    await prediction.save();

    // For demo purposes, return a mock prediction if ML backend is not available
    if (mlError.code === 'ECONNREFUSED' || mlError.code === 'ENOTFOUND') {
      // Generate mock prediction results
      const mockResults = generateMockPrediction();
      
      prediction.prediction = mockResults.prediction;
      prediction.features = mockResults.features;
      prediction.mlModelInfo = mockResults.mlModelInfo;
      prediction.status = 'completed';
      prediction.notes = 'Processed with demo data (ML backend unavailable)';
      
      await prediction.save();
      
      // Populate user info for response
      await prediction.populate('uploadedBy', 'firstName lastName');

      return res.status(201).json({
        success: true,
        message: 'Image processed with demo data (ML backend unavailable)',
        data: {
          prediction
        }
      });
    }

    return res.status(500).json({
      success: false,
      message: 'Failed to process image with ML backend',
      error: mlError.response?.data?.error || mlError.message
    });
  }
});

// Generate mock prediction for demo purposes
const generateMockPrediction = () => {
  const riskLevels = ['low', 'medium', 'high', 'critical'];
  const riskLevel = riskLevels[Math.floor(Math.random() * riskLevels.length)];
  const confidence = 0.7 + Math.random() * 0.3; // 0.7 to 1.0
  const probability = Math.random();

  return {
    prediction: {
      riskLevel,
      confidence,
      probability,
      timeToFailure: riskLevel === 'high' || riskLevel === 'critical' ? {
        hours: Math.floor(Math.random() * 72) + 12,
        range: { min: 12, max: 72 }
      } : undefined,
      affectedArea: Math.floor(Math.random() * 1000) + 100,
      volumeEstimate: Math.floor(Math.random() * 500) + 50
    },
    features: {
      crackDetection: {
        detected: Math.random() > 0.5,
        count: Math.floor(Math.random() * 5),
        totalLength: Math.random() * 100,
        averageWidth: Math.random() * 10
      },
      rockType: {
        primary: 'Sandstone',
        weatheringDegree: ['fresh', 'slightly', 'moderately'][Math.floor(Math.random() * 3)]
      },
      vegetation: {
        coverage: Math.floor(Math.random() * 100),
        type: 'Sparse shrubs'
      },
      waterSigns: {
        detected: Math.random() > 0.7,
        type: 'seepage'
      }
    },
    mlModelInfo: {
      modelName: 'RockfallNet-v2',
      modelVersion: '2.1.0',
      processingTime: Math.floor(Math.random() * 5000) + 1000,
      accuracy: 0.92,
      features: ['cracks', 'slope_angle', 'rock_type', 'weathering', 'vegetation']
    }
  };
};

// @desc    Get all predictions
// @route   GET /api/predictions
// @access  Private
const getPredictions = asyncHandler(async (req, res) => {
  const page = parseInt(req.query.page) || 1;
  const limit = parseInt(req.query.limit) || 10;
  const sortBy = req.query.sortBy || 'createdAt';
  const sortOrder = req.query.sortOrder === 'asc' ? 1 : -1;
  const status = req.query.status;
  const riskLevel = req.query.riskLevel;
  const uploadedBy = req.query.uploadedBy;
  const tags = req.query.tags;

  // Build query
  let query = {};
  
  if (status) {
    query.status = status;
  }
  
  if (riskLevel) {
    query['prediction.riskLevel'] = riskLevel;
  }
  
  if (uploadedBy && (req.user.role === 'admin' || uploadedBy === req.user.id)) {
    query.uploadedBy = uploadedBy;
  } else if (req.user.role === 'viewer') {
    // Viewers can only see their own predictions or public ones
    query.$or = [
      { uploadedBy: req.user.id },
      { isPublic: true }
    ];
  }
  
  if (tags) {
    query.tags = { $in: tags.split(',') };
  }

  const predictions = await Prediction.find(query)
    .sort({ [sortBy]: sortOrder })
    .limit(limit * 1)
    .skip((page - 1) * limit)
    .populate('uploadedBy', 'firstName lastName')
    .populate('alertId');

  const total = await Prediction.countDocuments(query);

  res.json({
    success: true,
    data: {
      predictions,
      pagination: {
        page,
        limit,
        total,
        pages: Math.ceil(total / limit)
      }
    }
  });
});

// @desc    Get single prediction
// @route   GET /api/predictions/:id
// @access  Private
const getPrediction = asyncHandler(async (req, res) => {
  const prediction = await Prediction.findById(req.params.id)
    .populate('uploadedBy', 'firstName lastName email')
    .populate('alertId');

  if (!prediction) {
    return res.status(404).json({
      success: false,
      message: 'Prediction not found'
    });
  }

  // Check if user can access this prediction
  if (req.user.role === 'viewer' && 
      prediction.uploadedBy._id.toString() !== req.user.id && 
      !prediction.isPublic) {
    return res.status(403).json({
      success: false,
      message: 'Not authorized to access this prediction'
    });
  }

  res.json({
    success: true,
    data: {
      prediction
    }
  });
});

// @desc    Create prediction manually
// @route   POST /api/predictions
// @access  Private (Admin, Operator)
const createPrediction = asyncHandler(async (req, res) => {
  const predictionData = {
    ...req.body,
    uploadedBy: req.user.id
  };

  const prediction = await Prediction.create(predictionData);
  
  // Populate user info
  await prediction.populate('uploadedBy', 'firstName lastName');

  // Emit real-time update
  const io = req.app.get('io');
  if (io) {
    emitNewPrediction(io, prediction);
  }

  res.status(201).json({
    success: true,
    message: 'Prediction created successfully',
    data: {
      prediction
    }
  });
});

// @desc    Update prediction
// @route   PUT /api/predictions/:id
// @access  Private (Admin, Operator)
const updatePrediction = asyncHandler(async (req, res) => {
  const prediction = await Prediction.findByIdAndUpdate(
    req.params.id,
    req.body,
    { new: true, runValidators: true }
  ).populate('uploadedBy', 'firstName lastName');

  if (!prediction) {
    return res.status(404).json({
      success: false,
      message: 'Prediction not found'
    });
  }

  res.json({
    success: true,
    message: 'Prediction updated successfully',
    data: {
      prediction
    }
  });
});

// @desc    Delete prediction
// @route   DELETE /api/predictions/:id
// @access  Private (Admin only)
const deletePrediction = asyncHandler(async (req, res) => {
  const prediction = await Prediction.findById(req.params.id);

  if (!prediction) {
    return res.status(404).json({
      success: false,
      message: 'Prediction not found'
    });
  }

  // Delete associated image file
  if (prediction.imageUrl) {
    const imagePath = path.join(__dirname, '..', prediction.imageUrl);
    if (fs.existsSync(imagePath)) {
      fs.unlinkSync(imagePath);
    }
  }

  await prediction.deleteOne();

  res.json({
    success: true,
    message: 'Prediction deleted successfully'
  });
});

// @desc    Get prediction statistics
// @route   GET /api/predictions/stats
// @access  Private
const getPredictionStats = asyncHandler(async (req, res) => {
  const totalPredictions = await Prediction.countDocuments();
  
  // Risk level distribution
  const riskDistribution = await Prediction.aggregate([
    { $group: { _id: '$prediction.riskLevel', count: { $sum: 1 } } }
  ]);

  // Status distribution
  const statusDistribution = await Prediction.aggregate([
    { $group: { _id: '$status', count: { $sum: 1 } } }
  ]);

  // Recent predictions (last 30 days)
  const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
  const recentPredictions = await Prediction.countDocuments({
    createdAt: { $gte: thirtyDaysAgo }
  });

  // High risk predictions
  const highRiskPredictions = await Prediction.countDocuments({
    'prediction.riskLevel': { $in: ['high', 'critical'] }
  });

  // Average confidence score
  const avgConfidence = await Prediction.aggregate([
    {
      $group: {
        _id: null,
        avgConfidence: { $avg: '$prediction.confidence' }
      }
    }
  ]);

  res.json({
    success: true,
    data: {
      totalPredictions,
      recentPredictions,
      highRiskPredictions,
      avgConfidence: avgConfidence[0]?.avgConfidence || 0,
      riskDistribution: riskDistribution.reduce((acc, curr) => {
        acc[curr._id] = curr.count;
        return acc;
      }, {}),
      statusDistribution: statusDistribution.reduce((acc, curr) => {
        acc[curr._id] = curr.count;
        return acc;
      }, {})
    }
  });
});

// @desc    Get predictions by location
// @route   GET /api/predictions/location/:lat/:lng
// @access  Private
const getPredictionsByLocation = asyncHandler(async (req, res) => {
  const { lat, lng } = req.params;
  const radius = parseFloat(req.query.radius) || 10; // Default 10km radius

  const predictions = await Prediction.find({
    'location.coordinates': {
      $near: {
        $geometry: {
          type: 'Point',
          coordinates: [parseFloat(lng), parseFloat(lat)]
        },
        $maxDistance: radius * 1000 // Convert km to meters
      }
    }
  })
  .populate('uploadedBy', 'firstName lastName')
  .limit(100); // Limit results

  res.json({
    success: true,
    data: {
      predictions,
      center: {
        lat: parseFloat(lat),
        lng: parseFloat(lng)
      },
      radius
    }
  });
});

module.exports = {
  uploadImageForPrediction,
  getPredictions,
  getPrediction,
  createPrediction,
  updatePrediction,
  deletePrediction,
  getPredictionStats,
  getPredictionsByLocation
};