const mongoose = require('mongoose');

const sensorSchema = new mongoose.Schema({
  sensorId: {
    type: String,
    required: [true, 'Sensor ID is required'],
    unique: true,
    trim: true,
    maxlength: [50, 'Sensor ID cannot exceed 50 characters']
  },
  name: {
    type: String,
    required: [true, 'Sensor name is required'],
    trim: true,
    maxlength: [100, 'Sensor name cannot exceed 100 characters']
  },
  type: {
    type: String,
    required: [true, 'Sensor type is required'],
    enum: [
      'displacement',
      'strain_gauge',
      'pore_pressure',
      'accelerometer',
      'tiltmeter',
      'weather_station',
      'seismometer',
      'laser_scanner',
      'camera',
      'rain_gauge',
      'temperature',
      'humidity',
      'wind_speed',
      'other'
    ]
  },
  description: {
    type: String,
    maxlength: [500, 'Description cannot exceed 500 characters']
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
        required: true,
        min: [-90, 'Latitude must be between -90 and 90'],
        max: [90, 'Latitude must be between -90 and 90']
      },
      longitude: {
        type: Number,
        required: true,
        min: [-180, 'Longitude must be between -180 and 180'],
        max: [180, 'Longitude must be between -180 and 180']
      }
    },
    elevation: {
      type: Number,
      min: [0, 'Elevation cannot be negative']
    },
    installationDepth: Number, // meters, if applicable
    orientation: {
      azimuth: Number, // degrees
      inclination: Number // degrees
    }
  },
  specifications: {
    manufacturer: String,
    model: String,
    serialNumber: String,
    range: {
      min: Number,
      max: Number,
      unit: String
    },
    accuracy: Number,
    resolution: Number,
    operatingTemperature: {
      min: Number,
      max: Number
    },
    powerRequirement: {
      voltage: Number,
      current: Number,
      type: String // battery, solar, mains
    }
  },
  configuration: {
    samplingRate: {
      type: Number,
      default: 60 // seconds
    },
    transmissionInterval: {
      type: Number,
      default: 300 // seconds
    },
    dataRetention: {
      type: Number,
      default: 365 // days
    },
    calibrationDate: Date,
    calibrationDue: Date,
    thresholds: {
      warning: {
        min: Number,
        max: Number
      },
      critical: {
        min: Number,
        max: Number
      }
    }
  },
  status: {
    type: String,
    enum: ['active', 'inactive', 'maintenance', 'error', 'offline'],
    default: 'active'
  },
  lastCommunication: {
    type: Date,
    default: Date.now
  },
  batteryLevel: {
    type: Number,
    min: 0,
    max: 100
  },
  signalStrength: {
    type: Number,
    min: -120,
    max: 0
  },
  firmware: {
    version: String,
    lastUpdated: Date
  },
  installationDate: {
    type: Date,
    required: true,
    default: Date.now
  },
  installedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  maintenanceSchedule: {
    interval: {
      type: Number,
      default: 90 // days
    },
    lastMaintenance: Date,
    nextMaintenance: Date,
    maintenanceNotes: [{
      date: Date,
      technician: String,
      notes: String,
      type: {
        type: String,
        enum: ['routine', 'repair', 'calibration', 'replacement']
      }
    }]
  },
  alerts: {
    enabled: {
      type: Boolean,
      default: true
    },
    offlineTimeout: {
      type: Number,
      default: 300 // seconds
    },
    batteryLowThreshold: {
      type: Number,
      default: 20 // percentage
    }
  },
  tags: [{
    type: String,
    trim: true,
    maxlength: [50, 'Tag cannot exceed 50 characters']
  }],
  isActive: {
    type: Boolean,
    default: true
  },
  metadata: {
    cost: Number,
    vendor: String,
    warrantyExpiration: Date,
    supportContact: String,
    documentationUrl: String,
    notes: String
  }
}, {
  timestamps: true,
  toJSON: { virtuals: true },
  toObject: { virtuals: true }
});

// Virtual for sensor health score
sensorSchema.virtual('healthScore').get(function() {
  let score = 100;
  
  // Deduct points for being offline
  if (this.status === 'offline' || this.status === 'error') {
    score -= 50;
  } else if (this.status === 'maintenance') {
    score -= 20;
  }
  
  // Deduct points for low battery
  if (this.batteryLevel && this.batteryLevel < 20) {
    score -= 30;
  } else if (this.batteryLevel && this.batteryLevel < 50) {
    score -= 10;
  }
  
  // Deduct points for poor signal
  if (this.signalStrength && this.signalStrength < -90) {
    score -= 20;
  } else if (this.signalStrength && this.signalStrength < -70) {
    score -= 10;
  }
  
  // Deduct points for overdue maintenance
  if (this.maintenanceSchedule.nextMaintenance && 
      this.maintenanceSchedule.nextMaintenance < new Date()) {
    score -= 15;
  }
  
  // Deduct points for old communication
  const timeSinceLastComm = Date.now() - this.lastCommunication.getTime();
  const offlineThreshold = (this.alerts.offlineTimeout || 300) * 1000; // Convert to ms
  
  if (timeSinceLastComm > offlineThreshold * 2) {
    score -= 25;
  } else if (timeSinceLastComm > offlineThreshold) {
    score -= 10;
  }
  
  return Math.max(score, 0);
});

// Virtual for checking if sensor is online
sensorSchema.virtual('isOnline').get(function() {
  const timeSinceLastComm = Date.now() - this.lastCommunication.getTime();
  const offlineThreshold = (this.alerts.offlineTimeout || 300) * 1000; // Convert to ms
  return timeSinceLastComm <= offlineThreshold;
});

// Indexes for better query performance
sensorSchema.index({ sensorId: 1 });
sensorSchema.index({ type: 1 });
sensorSchema.index({ status: 1 });
sensorSchema.index({ isActive: 1 });
sensorSchema.index({ lastCommunication: -1 });
sensorSchema.index({ 'location.coordinates.latitude': 1, 'location.coordinates.longitude': 1 });
sensorSchema.index({ installedBy: 1 });
sensorSchema.index({ tags: 1 });
sensorSchema.index({ 'maintenanceSchedule.nextMaintenance': 1 });

// Compound indexes
sensorSchema.index({ type: 1, status: 1 });
sensorSchema.index({ isActive: 1, status: 1 });

// Text search index
sensorSchema.index({
  name: 'text',
  description: 'text',
  'location.name': 'text',
  tags: 'text'
});

// Pre-save middleware to update next maintenance date
sensorSchema.pre('save', function(next) {
  if (this.isModified('maintenanceSchedule.lastMaintenance') || 
      this.isModified('maintenanceSchedule.interval')) {
    
    if (this.maintenanceSchedule.lastMaintenance && this.maintenanceSchedule.interval) {
      const nextDate = new Date(this.maintenanceSchedule.lastMaintenance);
      nextDate.setDate(nextDate.getDate() + this.maintenanceSchedule.interval);
      this.maintenanceSchedule.nextMaintenance = nextDate;
    }
  }
  next();
});

// Method to add maintenance record
sensorSchema.methods.addMaintenanceRecord = function(technician, notes, type = 'routine') {
  const maintenanceRecord = {
    date: new Date(),
    technician,
    notes,
    type
  };
  
  this.maintenanceSchedule.maintenanceNotes.push(maintenanceRecord);
  this.maintenanceSchedule.lastMaintenance = new Date();
  
  // Calculate next maintenance date
  const nextDate = new Date();
  nextDate.setDate(nextDate.getDate() + this.maintenanceSchedule.interval);
  this.maintenanceSchedule.nextMaintenance = nextDate;
  
  return this.save();
};

// Method to update sensor status
sensorSchema.methods.updateStatus = function(newStatus) {
  this.status = newStatus;
  this.lastCommunication = new Date();
  return this.save();
};

// Static method to find sensors by location
sensorSchema.statics.findByLocation = function(latitude, longitude, radiusKm = 10) {
  return this.find({
    'location.coordinates': {
      $near: {
        $geometry: {
          type: 'Point',
          coordinates: [longitude, latitude]
        },
        $maxDistance: radiusKm * 1000 // Convert km to meters
      }
    },
    isActive: true
  });
};

// Static method to find sensors needing maintenance
sensorSchema.statics.findMaintenanceDue = function(daysAhead = 7) {
  const futureDate = new Date();
  futureDate.setDate(futureDate.getDate() + daysAhead);
  
  return this.find({
    'maintenanceSchedule.nextMaintenance': { $lte: futureDate },
    isActive: true,
    status: { $ne: 'maintenance' }
  });
};

// Static method to find offline sensors
sensorSchema.statics.findOffline = function() {
  return this.find({
    $expr: {
      $gt: [
        { $subtract: [new Date(), '$lastCommunication'] },
        { $multiply: ['$alerts.offlineTimeout', 1000] }
      ]
    },
    isActive: true
  });
};

module.exports = mongoose.model('Sensor', sensorSchema);