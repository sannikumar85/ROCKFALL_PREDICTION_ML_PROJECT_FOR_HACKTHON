const mongoose = require('mongoose');

const alertSchema = new mongoose.Schema({
  predictionId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Prediction',
    required: true
  },
  type: {
    type: String,
    enum: ['rockfall_prediction', 'sensor_threshold', 'system_failure', 'maintenance', 'weather_warning'],
    required: true
  },
  severity: {
    type: String,
    enum: ['low', 'medium', 'high', 'critical'],
    required: true
  },
  title: {
    type: String,
    required: [true, 'Alert title is required'],
    maxlength: [200, 'Title cannot exceed 200 characters']
  },
  message: {
    type: String,
    required: [true, 'Alert message is required'],
    maxlength: [1000, 'Message cannot exceed 1000 characters']
  },
  location: {
    name: String,
    coordinates: {
      latitude: Number,
      longitude: Number
    },
    elevation: Number
  },
  affectedUsers: [{
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true
    },
    notificationMethod: [{
      type: String,
      enum: ['email', 'sms', 'push', 'dashboard']
    }],
    status: {
      type: String,
      enum: ['pending', 'sent', 'delivered', 'failed', 'acknowledged'],
      default: 'pending'
    },
    sentAt: Date,
    acknowledgedAt: Date,
    readAt: Date
  }],
  data: {
    riskLevel: String,
    confidence: Number,
    probability: Number,
    timeToFailure: {
      hours: Number,
      range: {
        min: Number,
        max: Number
      }
    },
    affectedArea: Number,
    volumeEstimate: Number,
    sensorReadings: mongoose.Schema.Types.Mixed,
    weatherData: mongoose.Schema.Types.Mixed,
    additionalInfo: mongoose.Schema.Types.Mixed
  },
  status: {
    type: String,
    enum: ['active', 'acknowledged', 'resolved', 'expired', 'cancelled'],
    default: 'active'
  },
  priority: {
    type: Number,
    min: 1,
    max: 10,
    default: 5
  },
  acknowledgedBy: [{
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User'
    },
    acknowledgedAt: Date,
    notes: String
  }],
  resolvedBy: {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User'
    },
    resolvedAt: Date,
    resolution: String,
    notes: String
  },
  escalationLevel: {
    type: Number,
    default: 0,
    min: 0,
    max: 5
  },
  escalationHistory: [{
    level: Number,
    escalatedAt: Date,
    escalatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User'
    },
    reason: String
  }],
  expiresAt: {
    type: Date,
    index: { expireAfterSeconds: 0 }
  },
  autoResolve: {
    type: Boolean,
    default: false
  },
  tags: [{
    type: String,
    trim: true,
    maxlength: [50, 'Tag cannot exceed 50 characters']
  }],
  metadata: {
    source: String,
    triggeredBy: String,
    correlationId: String,
    parentAlertId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Alert'
    },
    relatedAlerts: [{
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Alert'
    }]
  }
}, {
  timestamps: true,
  toJSON: { virtuals: true },
  toObject: { virtuals: true }
});

// Virtual for calculating alert age
alertSchema.virtual('age').get(function() {
  return Date.now() - this.createdAt.getTime();
});

// Virtual for calculating response time
alertSchema.virtual('responseTime').get(function() {
  if (this.acknowledgedBy.length > 0) {
    const firstAck = this.acknowledgedBy[0];
    return firstAck.acknowledgedAt.getTime() - this.createdAt.getTime();
  }
  return null;
});

// Virtual for calculating resolution time
alertSchema.virtual('resolutionTime').get(function() {
  if (this.resolvedBy && this.resolvedBy.resolvedAt) {
    return this.resolvedBy.resolvedAt.getTime() - this.createdAt.getTime();
  }
  return null;
});

// Indexes for better query performance
alertSchema.index({ type: 1 });
alertSchema.index({ severity: 1 });
alertSchema.index({ status: 1 });
alertSchema.index({ priority: -1 });
alertSchema.index({ createdAt: -1 });
alertSchema.index({ 'affectedUsers.userId': 1 });
alertSchema.index({ predictionId: 1 });
alertSchema.index({ escalationLevel: 1 });
alertSchema.index({ expiresAt: 1 });
alertSchema.index({ tags: 1 });
alertSchema.index({ 'location.coordinates.latitude': 1, 'location.coordinates.longitude': 1 });

// Compound indexes
alertSchema.index({ severity: 1, status: 1, createdAt: -1 });
alertSchema.index({ type: 1, status: 1, createdAt: -1 });

// Text search index
alertSchema.index({
  title: 'text',
  message: 'text',
  tags: 'text',
  'location.name': 'text'
});

// Pre-save middleware to set priority based on severity
alertSchema.pre('save', function(next) {
  if (this.isNew) {
    const severityPriorities = {
      low: 3,
      medium: 5,
      high: 8,
      critical: 10
    };
    this.priority = severityPriorities[this.severity] || 5;
    
    // Set expiration time for non-critical alerts
    if (this.severity !== 'critical' && !this.expiresAt) {
      const expirationHours = {
        low: 72,    // 3 days
        medium: 48, // 2 days
        high: 24    // 1 day
      };
      const hours = expirationHours[this.severity] || 24;
      this.expiresAt = new Date(Date.now() + hours * 60 * 60 * 1000);
    }
  }
  next();
});

// Method to add acknowledgment
alertSchema.methods.acknowledge = function(userId, notes = '') {
  const acknowledgment = {
    userId,
    acknowledgedAt: new Date(),
    notes
  };
  
  this.acknowledgedBy.push(acknowledgment);
  
  // Update status if first acknowledgment
  if (this.status === 'active') {
    this.status = 'acknowledged';
  }
  
  return this.save();
};

// Method to resolve alert
alertSchema.methods.resolve = function(userId, resolution, notes = '') {
  this.resolvedBy = {
    userId,
    resolvedAt: new Date(),
    resolution,
    notes
  };
  this.status = 'resolved';
  
  return this.save();
};

// Method to escalate alert
alertSchema.methods.escalate = function(userId, reason = 'Manual escalation') {
  const newLevel = this.escalationLevel + 1;
  
  this.escalationHistory.push({
    level: newLevel,
    escalatedAt: new Date(),
    escalatedBy: userId,
    reason
  });
  
  this.escalationLevel = newLevel;
  
  // Increase priority
  this.priority = Math.min(this.priority + 2, 10);
  
  return this.save();
};

// Static method to find active alerts for a user
alertSchema.statics.findActiveForUser = function(userId) {
  return this.find({
    'affectedUsers.userId': userId,
    status: { $in: ['active', 'acknowledged'] }
  }).populate('predictionId').sort({ priority: -1, createdAt: -1 });
};

// Static method to find alerts by location
alertSchema.statics.findByLocation = function(latitude, longitude, radiusKm = 10) {
  return this.find({
    'location.coordinates': {
      $near: {
        $geometry: {
          type: 'Point',
          coordinates: [longitude, latitude]
        },
        $maxDistance: radiusKm * 1000 // Convert km to meters
      }
    }
  });
};

module.exports = mongoose.model('Alert', alertSchema);