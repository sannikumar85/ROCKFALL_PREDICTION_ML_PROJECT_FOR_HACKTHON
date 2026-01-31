const mongoose = require('mongoose');

const predictionSchema = new mongoose.Schema({
  imageUrl: {
    type: String,
    required: [true, 'Image URL is required']
  },
  originalFileName: {
    type: String,
    required: true
  },
  fileSize: {
    type: Number,
    required: true
  },
  mimeType: {
    type: String,
    required: true
  },
  uploadedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  location: {
    name: {
      type: String,
      trim: true,
      maxlength: [100, 'Location name cannot exceed 100 characters']
    },
    coordinates: {
      latitude: {
        type: Number,
        min: [-90, 'Latitude must be between -90 and 90'],
        max: [90, 'Latitude must be between -90 and 90']
      },
      longitude: {
        type: Number,
        min: [-180, 'Longitude must be between -180 and 180'],
        max: [180, 'Longitude must be between -180 and 180']
      }
    },
    elevation: {
      type: Number,
      min: [0, 'Elevation cannot be negative']
    },
    slope: {
      angle: Number,
      aspect: String
    }
  },
  prediction: {
    riskLevel: {
      type: String,
      enum: ['low', 'medium', 'high', 'critical'],
      required: true
    },
    confidence: {
      type: Number,
      required: true,
      min: [0, 'Confidence must be between 0 and 1'],
      max: [1, 'Confidence must be between 0 and 1']
    },
    probability: {
      type: Number,
      required: true,
      min: [0, 'Probability must be between 0 and 1'],
      max: [1, 'Probability must be between 0 and 1']
    },
    timeToFailure: {
      hours: Number,
      range: {
        min: Number,
        max: Number
      }
    },
    affectedArea: {
      type: Number, // square meters
      min: [0, 'Affected area cannot be negative']
    },
    volumeEstimate: {
      type: Number, // cubic meters
      min: [0, 'Volume estimate cannot be negative']
    }
  },
  features: {
    crackDetection: {
      detected: Boolean,
      count: Number,
      totalLength: Number, // meters
      averageWidth: Number, // millimeters
      locations: [{
        x: Number,
        y: Number,
        width: Number,
        length: Number
      }]
    },
    rockType: {
      primary: String,
      secondary: String,
      weatheringDegree: {
        type: String,
        enum: ['fresh', 'slightly', 'moderately', 'highly', 'completely']
      }
    },
    vegetation: {
      coverage: Number, // percentage
      type: String
    },
    waterSigns: {
      detected: Boolean,
      type: String, // seepage, standing water, etc.
      extent: Number
    }
  },
  sensorData: {
    displacement: {
      x: Number,
      y: Number,
      z: Number,
      timestamp: Date
    },
    strain: {
      value: Number,
      unit: String,
      timestamp: Date
    },
    porePressure: {
      value: Number,
      unit: String,
      timestamp: Date
    },
    vibration: {
      amplitude: Number,
      frequency: Number,
      timestamp: Date
    }
  },
  environmentalData: {
    weather: {
      temperature: Number,
      humidity: Number,
      rainfall: Number,
      windSpeed: Number,
      windDirection: Number,
      timestamp: Date
    },
    recentEvents: [{
      type: String, // earthquake, heavy rain, blasting, etc.
      magnitude: Number,
      timestamp: Date,
      distance: Number // meters from site
    }]
  },
  mlModelInfo: {
    modelName: {
      type: String,
      required: true
    },
    modelVersion: {
      type: String,
      required: true
    },
    processingTime: {
      type: Number, // milliseconds
      required: true
    },
    accuracy: Number,
    features: [String] // list of features used by the model
  },
  status: {
    type: String,
    enum: ['processing', 'completed', 'failed', 'archived'],
    default: 'processing'
  },
  notes: {
    type: String,
    maxlength: [1000, 'Notes cannot exceed 1000 characters']
  },
  tags: [{
    type: String,
    trim: true,
    maxlength: [50, 'Tag cannot exceed 50 characters']
  }],
  isPublic: {
    type: Boolean,
    default: false
  },
  alertTriggered: {
    type: Boolean,
    default: false
  },
  alertId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Alert'
  }
}, {
  timestamps: true,
  toJSON: { virtuals: true },
  toObject: { virtuals: true }
});

// Virtual for risk score calculation
predictionSchema.virtual('riskScore').get(function() {
  const riskMultipliers = {
    low: 1,
    medium: 2,
    high: 3,
    critical: 4
  };
  return (riskMultipliers[this.prediction.riskLevel] || 1) * this.prediction.probability * this.prediction.confidence;
});

// Indexes for better query performance
predictionSchema.index({ uploadedBy: 1 });
predictionSchema.index({ 'prediction.riskLevel': 1 });
predictionSchema.index({ status: 1 });
predictionSchema.index({ createdAt: -1 });
predictionSchema.index({ 'location.coordinates.latitude': 1, 'location.coordinates.longitude': 1 });
predictionSchema.index({ tags: 1 });
predictionSchema.index({ isPublic: 1 });

// Text search index
predictionSchema.index({
  'location.name': 'text',
  notes: 'text',
  tags: 'text'
});

// Middleware to update alert status
predictionSchema.post('save', async function() {
  if (this.prediction.riskLevel === 'high' || this.prediction.riskLevel === 'critical') {
    // Trigger alert creation if not already triggered
    if (!this.alertTriggered) {
      const Alert = mongoose.model('Alert');
      const alert = new Alert({
        predictionId: this._id,
        type: 'rockfall_prediction',
        severity: this.prediction.riskLevel,
        message: `High risk rockfall prediction detected at ${this.location.name || 'Unknown location'}`,
        location: this.location,
        affectedUsers: [], // Will be populated by alert service
        data: {
          riskLevel: this.prediction.riskLevel,
          confidence: this.prediction.confidence,
          probability: this.prediction.probability
        }
      });
      
      const savedAlert = await alert.save();
      this.alertTriggered = true;
      this.alertId = savedAlert._id;
      await this.save();
    }
  }
});

module.exports = mongoose.model('Prediction', predictionSchema);