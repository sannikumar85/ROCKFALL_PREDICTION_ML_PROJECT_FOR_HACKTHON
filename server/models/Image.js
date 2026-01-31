const mongoose = require('mongoose');

const imageSchema = new mongoose.Schema({
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  filename: {
    type: String,
    required: true
  },
  originalName: {
    type: String,
    required: true
  },
  path: {
    type: String,
    required: true
  },
  size: {
    type: Number,
    required: true
  },
  mimeType: {
    type: String,
    required: true
  },
  description: {
    type: String,
    default: ''
  },
  location: {
    name: String,
    coordinates: {
      latitude: Number,
      longitude: Number
    },
    address: String
  },
  prediction: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Prediction'
  },
  status: {
    type: String,
    enum: ['processing', 'completed', 'failed'],
    default: 'processing'
  },
  metadata: {
    type: mongoose.Schema.Types.Mixed,
    default: {}
  }
}, {
  timestamps: true
});

// Index for efficient queries
imageSchema.index({ user: 1, createdAt: -1 });
imageSchema.index({ status: 1 });
imageSchema.index({ 'location.coordinates': '2dsphere' });

// Virtual for image URL
imageSchema.virtual('url').get(function() {
  return `/uploads/images/${this.filename}`;
});

// Ensure virtual fields are serialized
imageSchema.set('toJSON', { virtuals: true });

module.exports = mongoose.model('Image', imageSchema);