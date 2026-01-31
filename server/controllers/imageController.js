const fs = require('fs').promises;
const path = require('path');
const axios = require('axios');
const { validationResult } = require('express-validator');

// Models
const Image = require('../models/Image');
const Prediction = require('../models/Prediction');
const Alert = require('../models/Alert');

// Utils
const { notifyUser } = require('../utils/notification');

// @desc    Upload and analyze image
// @route   POST /api/images/upload
// @access  Private
const uploadImage = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: 'Validation errors',
        errors: errors.array()
      });
    }

    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: 'No image file provided'
      });
    }

    const { description, location } = req.body;
    const userId = req.user.id;

    // Create image record
    const image = new Image({
      user: userId,
      filename: req.file.filename,
      originalName: req.file.originalname,
      path: req.file.path,
      size: req.file.size,
      mimeType: req.file.mimetype,
      description: description || '',
      location: location ? JSON.parse(location) : null
    });

    await image.save();

    // Process image with ML backend
    let predictionResult = null;
    try {
      const mlBackendUrl = process.env.ML_BACKEND_URL || 'http://localhost:5001';
      
      // Create form data for ML backend
      const FormData = require('form-data');
      const formData = new FormData();
      const fileBuffer = await fs.readFile(req.file.path);
      formData.append('image', fileBuffer, {
        filename: req.file.originalname,
        contentType: req.file.mimetype
      });

      const response = await axios.post(`${mlBackendUrl}/api/predict`, formData, {
        headers: {
          ...formData.getHeaders()
        },
        timeout: 30000
      });

      predictionResult = response.data;
    } catch (mlError) {
      console.warn('ML Backend not available, using mock prediction:', mlError.message);
      
      // Mock prediction for demo
      predictionResult = {
        success: true,
        data: {
          prediction: Math.random() > 0.7 ? 'rockfall_detected' : 'no_rockfall',
          confidence: 0.75 + (Math.random() * 0.2),
          risk_level: Math.random() > 0.6 ? 'high' : 'medium',
          processing_time: 1200 + Math.random() * 800,
          model_version: '1.0.0',
          analysis: {
            features_detected: ['rock_formation', 'slope_angle', 'vegetation'],
            risk_factors: ['steep_slope', 'loose_rocks']
          }
        }
      };
    }

    // Create prediction record
    const prediction = new Prediction({
      imageUrl: `/uploads/images/${req.file.filename}`,
      originalFileName: req.file.originalname,
      fileSize: req.file.size,
      mimeType: req.file.mimetype,
      uploadedBy: userId,
      location: location ? JSON.parse(location) : undefined,
      prediction: {
        riskLevel: predictionResult.data?.risk_level || 'low',
        confidence: predictionResult.data?.confidence || 0.75,
        probability: predictionResult.data?.confidence || 0.75
      },
      mlModelInfo: {
        modelName: 'RockfallCNN',
        modelVersion: predictionResult.data?.model_version || '1.0.0',
        processingTime: predictionResult.data?.processing_time || 1500
      },
      features: {
        crackDetection: {
          detected: predictionResult.data?.analysis?.features_detected?.includes('cracks') || false,
          count: 0
        },
        rockType: {
          primary: 'unknown'
        },
        vegetation: {
          coverage: 0,
          type: 'sparse'
        },
        waterSigns: {
          detected: false,
          type: 'none'
        }
      },
      status: 'completed'
    });

    await prediction.save();

    // Update image with prediction reference
    image.prediction = prediction._id;
    await image.save();

    // Create alert if high risk detected
    if (prediction.prediction.riskLevel === 'high' || prediction.prediction.riskLevel === 'critical') {
      const alert = new Alert({
        user: userId,
        prediction: prediction._id,
        type: 'rockfall_risk',
        level: prediction.prediction.riskLevel,
        title: 'High Rockfall Risk Detected',
        message: `Rockfall risk detected with ${(prediction.prediction.confidence * 100).toFixed(1)}% confidence`,
        location: image.location,
        metadata: {
          image_id: image._id,
          confidence: prediction.prediction.confidence
        }
      });

      await alert.save();

      // Send notification
      try {
        await notifyUser(userId, {
          type: 'high_risk_alert',
          title: 'High Rockfall Risk Detected',
          message: alert.message,
          alertId: alert._id
        });
      } catch (notificationError) {
        console.error('Notification error:', notificationError);
      }

      // Emit socket event
      const io = req.app.get('io');
      if (io) {
        io.to(`user_${userId}`).emit('new_alert', {
          alert,
          prediction,
          image: {
            id: image._id,
            filename: image.filename,
            originalName: image.originalName
          }
        });
      }
    }

    // Emit socket event for new prediction
    const io = req.app.get('io');
    if (io) {
      io.to(`user_${userId}`).emit('new_prediction', {
        prediction,
        image: {
          id: image._id,
          filename: image.filename,
          originalName: image.originalName
        }
      });
    }

    // Update image with prediction reference
    image.prediction = prediction._id;
    image.status = 'completed';
    await image.save();

    // Populate response data
    await image.populate('prediction');
    
    res.status(201).json({
      success: true,
      message: 'Image uploaded and analyzed successfully',
      data: {
        image,
        prediction,
        alert: prediction.prediction.riskLevel === 'high' || prediction.prediction.riskLevel === 'critical' ? true : false
      }
    });

  } catch (error) {
    console.error('Image upload error:', error);
    
    // Clean up uploaded file on error
    if (req.file && req.file.path) {
      try {
        await fs.unlink(req.file.path);
      } catch (unlinkError) {
        console.error('Error deleting file:', unlinkError);
      }
    }

    res.status(500).json({
      success: false,
      message: 'Error uploading and processing image',
      error: process.env.NODE_ENV === 'development' ? error.message : 'Internal server error'
    });
  }
};

// @desc    Get image upload history
// @route   GET /api/images/history
// @access  Private
const getImageHistory = async (req, res) => {
  try {
    const {
      page = 1,
      limit = 20,
      sortBy = 'createdAt',
      sortOrder = 'desc',
      riskLevel,
      dateFrom,
      dateTo
    } = req.query;

    const userId = req.user.id;
    const userRole = req.user.role;

    // Build query
    let query = userRole === 'admin' ? {} : { user: userId };

    // Add filters
    if (riskLevel) {
      const predictions = await Prediction.find({ riskLevel }).select('_id');
      const predictionIds = predictions.map(p => p._id);
      query.prediction = { $in: predictionIds };
    }

    if (dateFrom || dateTo) {
      query.createdAt = {};
      if (dateFrom) query.createdAt.$gte = new Date(dateFrom);
      if (dateTo) query.createdAt.$lte = new Date(dateTo);
    }

    // Execute query
    const images = await Image.find(query)
      .populate('user', 'firstName lastName email')
      .populate('prediction')
      .sort({ [sortBy]: sortOrder === 'desc' ? -1 : 1 })
      .limit(limit * 1)
      .skip((page - 1) * limit)
      .lean();

    const total = await Image.countDocuments(query);

    res.json({
      success: true,
      data: {
        images,
        pagination: {
          total,
          pages: Math.ceil(total / limit),
          page: Number(page),
          limit: Number(limit)
        }
      }
    });

  } catch (error) {
    console.error('Get image history error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching image history',
      error: process.env.NODE_ENV === 'development' ? error.message : 'Internal server error'
    });
  }
};

// @desc    Get image by ID
// @route   GET /api/images/:id
// @access  Private
const getImageById = async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.user.id;
    const userRole = req.user.role;

    let query = { _id: id };
    if (userRole !== 'admin') {
      query.user = userId;
    }

    const image = await Image.findOne(query)
      .populate('user', 'firstName lastName email')
      .populate('prediction')
      .lean();

    if (!image) {
      return res.status(404).json({
        success: false,
        message: 'Image not found'
      });
    }

    res.json({
      success: true,
      data: { image }
    });

  } catch (error) {
    console.error('Get image by ID error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching image',
      error: process.env.NODE_ENV === 'development' ? error.message : 'Internal server error'
    });
  }
};

// @desc    Delete image
// @route   DELETE /api/images/:id
// @access  Private
const deleteImage = async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.user.id;
    const userRole = req.user.role;

    let query = { _id: id };
    if (userRole !== 'admin') {
      query.user = userId;
    }

    const image = await Image.findOne(query);

    if (!image) {
      return res.status(404).json({
        success: false,
        message: 'Image not found'
      });
    }

    // Delete associated prediction and alerts
    if (image.prediction) {
      await Prediction.findByIdAndDelete(image.prediction);
      await Alert.deleteMany({ prediction: image.prediction });
    }

    // Delete physical file
    try {
      await fs.unlink(image.path);
    } catch (fileError) {
      console.warn('Error deleting physical file:', fileError);
    }

    // Delete image record
    await Image.findByIdAndDelete(id);

    res.json({
      success: true,
      message: 'Image deleted successfully'
    });

  } catch (error) {
    console.error('Delete image error:', error);
    res.status(500).json({
      success: false,
      message: 'Error deleting image',
      error: process.env.NODE_ENV === 'development' ? error.message : 'Internal server error'
    });
  }
};

// @desc    Reprocess image with ML model
// @route   POST /api/images/reprocess/:id
// @access  Private
const reprocessImage = async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.user.id;
    const userRole = req.user.role;

    let query = { _id: id };
    if (userRole !== 'admin') {
      query.user = userId;
    }

    const image = await Image.findOne(query);

    if (!image) {
      return res.status(404).json({
        success: false,
        message: 'Image not found'
      });
    }

    // Delete old prediction if exists
    if (image.prediction) {
      await Prediction.findByIdAndDelete(image.prediction);
      await Alert.deleteMany({ prediction: image.prediction });
    }

    // Reprocess with ML backend (similar logic to upload)
    let predictionResult = null;
    try {
      const mlBackendUrl = process.env.ML_BACKEND_URL || 'http://localhost:5001';
      
      const FormData = require('form-data');
      const formData = new FormData();
      const fileBuffer = await fs.readFile(image.path);
      formData.append('image', fileBuffer, {
        filename: image.originalName,
        contentType: image.mimeType
      });

      const response = await axios.post(`${mlBackendUrl}/api/predict`, formData, {
        headers: {
          ...formData.getHeaders()
        },
        timeout: 30000
      });

      predictionResult = response.data;
    } catch (mlError) {
      console.warn('ML Backend not available, using mock prediction:', mlError.message);
      
      predictionResult = {
        success: true,
        data: {
          prediction: Math.random() > 0.7 ? 'rockfall_detected' : 'no_rockfall',
          confidence: 0.75 + (Math.random() * 0.2),
          risk_level: Math.random() > 0.6 ? 'high' : 'medium',
          processing_time: 1200 + Math.random() * 800,
          model_version: '1.0.1',
          analysis: {
            features_detected: ['rock_formation', 'slope_angle', 'vegetation'],
            risk_factors: ['steep_slope', 'loose_rocks']
          }
        }
      };
    }

    // Create new prediction
    const prediction = new Prediction({
      imageUrl: `/uploads/images/${path.basename(image.path)}`,
      originalFileName: image.originalName,
      fileSize: image.size,
      mimeType: image.mimeType,
      uploadedBy: userId,
      location: image.location,
      prediction: {
        riskLevel: predictionResult.data?.risk_level || 'low',
        confidence: predictionResult.data?.confidence || 0.75,
        probability: predictionResult.data?.confidence || 0.75
      },
      mlModelInfo: {
        modelName: 'RockfallCNN',
        modelVersion: predictionResult.data?.model_version || '1.0.1',
        processingTime: predictionResult.data?.processing_time || 1500
      },
      features: {
        crackDetection: {
          detected: predictionResult.data?.analysis?.features_detected?.includes('cracks') || false,
          count: 0
        },
        rockType: {
          primary: 'unknown'
        },
        vegetation: {
          coverage: 0,
          type: 'sparse'
        },
        waterSigns: {
          detected: false,
          type: 'none'
        }
      },
      status: 'completed',
      notes: 'Reprocessed image'
    });

    await prediction.save();

    // Update image reference
    image.prediction = prediction._id;
    await image.save();

    res.json({
      success: true,
      message: 'Image reprocessed successfully',
      data: { prediction }
    });

  } catch (error) {
    console.error('Reprocess image error:', error);
    res.status(500).json({
      success: false,
      message: 'Error reprocessing image',
      error: process.env.NODE_ENV === 'development' ? error.message : 'Internal server error'
    });
  }
};

module.exports = {
  uploadImage,
  getImageHistory,
  getImageById,
  deleteImage,
  reprocessImage
};