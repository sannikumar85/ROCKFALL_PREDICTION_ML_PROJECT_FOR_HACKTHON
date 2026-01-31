const mongoose = require('mongoose');

const sensorDataSchema = new mongoose.Schema({
  sensorId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Sensor',
    required: true
  },
  timestamp: {
    type: Date,
    required: true,
    default: Date.now,
    index: true
  },
  value: {
    type: mongoose.Schema.Types.Mixed, // Can be number, array, or object depending on sensor type
    required: true
  },
  unit: {
    type: String,
    required: true
  },
  quality: {
    type: String,
    enum: ['good', 'questionable', 'poor', 'bad'],
    default: 'good'
  },
  flags: {
    calibrated: {
      type: Boolean,
      default: true
    },
    validated: {
      type: Boolean,
      default: false
    },
    anomaly: {
      type: Boolean,
      default: false
    },
    outOfRange: {
      type: Boolean,
      default: false
    }
  },
  metadata: {
    batteryLevel: Number,
    signalStrength: Number,
    temperature: Number, // Device temperature
    humidity: Number,    // Device humidity if available
    processingTime: Number, // Time taken to process/transmit data
    sequenceNumber: Number,
    checksum: String
  },
  location: {
    coordinates: {
      latitude: Number,
      longitude: Number
    },
    elevation: Number
  },
  rawData: mongoose.Schema.Types.Mixed, // Store raw sensor data if needed
  processedData: {
    filtered: mongoose.Schema.Types.Mixed,
    aggregated: mongoose.Schema.Types.Mixed,
    derivatives: mongoose.Schema.Types.Mixed
  }
}, {
  timestamps: { 
    createdAt: 'receivedAt', // When data was received by server
    updatedAt: false 
  }
});

// Indexes for time-series data queries
sensorDataSchema.index({ sensorId: 1, timestamp: -1 });
sensorDataSchema.index({ timestamp: -1 });
sensorDataSchema.index({ sensorId: 1, quality: 1, timestamp: -1 });
sensorDataSchema.index({ 'flags.anomaly': 1, timestamp: -1 });
sensorDataSchema.index({ quality: 1 });

// TTL index for automatic data cleanup (optional - keep data for 1 year by default)
sensorDataSchema.index({ timestamp: 1 }, { expireAfterSeconds: 31536000 }); // 365 days

// Static methods for time-series queries
sensorDataSchema.statics.getLatestBySensor = function(sensorId, limit = 100) {
  return this.find({ sensorId })
    .sort({ timestamp: -1 })
    .limit(limit)
    .populate('sensorId', 'name type');
};

sensorDataSchema.statics.getDataInRange = function(sensorId, startTime, endTime) {
  return this.find({
    sensorId,
    timestamp: {
      $gte: startTime,
      $lte: endTime
    }
  }).sort({ timestamp: 1 });
};

sensorDataSchema.statics.getAggregatedData = function(sensorId, startTime, endTime, interval = '1h') {
  const intervalMs = {
    '1m': 60000,
    '5m': 300000,
    '15m': 900000,
    '30m': 1800000,
    '1h': 3600000,
    '6h': 21600000,
    '12h': 43200000,
    '1d': 86400000
  };

  const groupInterval = intervalMs[interval] || 3600000;

  return this.aggregate([
    {
      $match: {
        sensorId: mongoose.Types.ObjectId(sensorId),
        timestamp: {
          $gte: startTime,
          $lte: endTime
        },
        quality: { $in: ['good', 'questionable'] }
      }
    },
    {
      $group: {
        _id: {
          $floor: {
            $divide: [
              { $subtract: ['$timestamp', new Date(0)] },
              groupInterval
            ]
          }
        },
        timestamp: { $first: '$timestamp' },
        count: { $sum: 1 },
        avgValue: { $avg: '$value' },
        minValue: { $min: '$value' },
        maxValue: { $max: '$value' },
        stdDev: { $stdDevPop: '$value' }
      }
    },
    {
      $sort: { timestamp: 1 }
    }
  ]);
};

// Method to detect anomalies (basic threshold-based)
sensorDataSchema.methods.detectAnomalies = async function() {
  const sensor = await mongoose.model('Sensor').findById(this.sensorId);
  
  if (!sensor || !sensor.configuration.thresholds) {
    return false;
  }

  const { warning, critical } = sensor.configuration.thresholds;
  let isAnomaly = false;

  // Check if value is outside thresholds
  if (typeof this.value === 'number') {
    if (warning) {
      if ((warning.min !== undefined && this.value < warning.min) ||
          (warning.max !== undefined && this.value > warning.max)) {
        this.flags.outOfRange = true;
        this.quality = 'questionable';
      }
    }

    if (critical) {
      if ((critical.min !== undefined && this.value < critical.min) ||
          (critical.max !== undefined && this.value > critical.max)) {
        this.flags.outOfRange = true;
        this.flags.anomaly = true;
        this.quality = 'bad';
        isAnomaly = true;
      }
    }
  }

  return isAnomaly;
};

module.exports = mongoose.model('SensorData', sensorDataSchema);