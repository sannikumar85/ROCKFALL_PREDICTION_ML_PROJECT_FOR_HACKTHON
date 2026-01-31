const Alert = require('../models/Alert');
const User = require('../models/User');
const { asyncHandler } = require('../middleware/errorHandler');
const { sendAlertEmail } = require('../utils/email');
const { sendSmsAlert } = require('../utils/sms');
const { emitNewAlert } = require('../utils/socketHandlers');

// @desc    Get all alerts
// @route   GET /api/alerts
// @access  Private
const getAlerts = asyncHandler(async (req, res) => {
  const page = parseInt(req.query.page) || 1;
  const limit = parseInt(req.query.limit) || 20;
  const sortBy = req.query.sortBy || 'createdAt';
  const sortOrder = req.query.sortOrder === 'asc' ? 1 : -1;
  const status = req.query.status;
  const severity = req.query.severity;
  const type = req.query.type;

  // Build query
  let query = {};
  
  if (status) {
    query.status = status;
  }
  
  if (severity) {
    query.severity = severity;
  }
  
  if (type) {
    query.type = type;
  }

  // For viewers, only show alerts they're affected by
  if (req.user.role === 'viewer') {
    query['affectedUsers.userId'] = req.user.id;
  }

  const alerts = await Alert.find(query)
    .sort({ [sortBy]: sortOrder })
    .limit(limit * 1)
    .skip((page - 1) * limit)
    .populate('predictionId')
    .populate('affectedUsers.userId', 'firstName lastName email')
    .populate('acknowledgedBy.userId', 'firstName lastName')
    .populate('resolvedBy.userId', 'firstName lastName');

  const total = await Alert.countDocuments(query);

  res.json({
    success: true,
    data: {
      alerts,
      pagination: {
        page,
        limit,
        total,
        pages: Math.ceil(total / limit)
      }
    }
  });
});

// @desc    Get user's alerts
// @route   GET /api/alerts/my-alerts
// @access  Private
const getUserAlerts = asyncHandler(async (req, res) => {
  const page = parseInt(req.query.page) || 1;
  const limit = parseInt(req.query.limit) || 20;
  const status = req.query.status;

  let query = {
    'affectedUsers.userId': req.user.id
  };

  if (status) {
    query.status = status;
  }

  const alerts = await Alert.find(query)
    .sort({ createdAt: -1 })
    .limit(limit * 1)
    .skip((page - 1) * limit)
    .populate('predictionId');

  const total = await Alert.countDocuments(query);

  res.json({
    success: true,
    data: {
      alerts,
      pagination: {
        page,
        limit,
        total,
        pages: Math.ceil(total / limit)
      }
    }
  });
});

// @desc    Get single alert
// @route   GET /api/alerts/:id
// @access  Private
const getAlert = asyncHandler(async (req, res) => {
  const alert = await Alert.findById(req.params.id)
    .populate('predictionId')
    .populate('affectedUsers.userId', 'firstName lastName email')
    .populate('acknowledgedBy.userId', 'firstName lastName')
    .populate('resolvedBy.userId', 'firstName lastName');

  if (!alert) {
    return res.status(404).json({
      success: false,
      message: 'Alert not found'
    });
  }

  // Check if user can access this alert
  const canAccess = req.user.role === 'admin' || 
                   req.user.role === 'operator' ||
                   alert.affectedUsers.some(user => user.userId._id.toString() === req.user.id);

  if (!canAccess) {
    return res.status(403).json({
      success: false,
      message: 'Not authorized to access this alert'
    });
  }

  res.json({
    success: true,
    data: {
      alert
    }
  });
});

// @desc    Create alert
// @route   POST /api/alerts
// @access  Private (Admin, Operator)
const createAlert = asyncHandler(async (req, res) => {
  const {
    predictionId,
    type,
    severity,
    title,
    message,
    location,
    affectedUserIds,
    data,
    priority,
    expiresAt
  } = req.body;

  // Create affected users array
  let affectedUsers = [];
  
  if (affectedUserIds && affectedUserIds.length > 0) {
    affectedUsers = affectedUserIds.map(userId => ({
      userId,
      notificationMethod: ['email', 'push'], // Default methods
      status: 'pending'
    }));
  } else {
    // If no specific users, notify all users based on severity
    const users = await User.find({ 
      isActive: true,
      $or: [
        { role: 'admin' },
        { role: 'operator' },
        ...(severity === 'high' || severity === 'critical' ? [{ role: 'viewer' }] : [])
      ]
    });

    affectedUsers = users.map(user => {
      const methods = ['push'];
      
      // Add email if user has email notifications enabled
      if (user.preferences.notifications.email) {
        methods.push('email');
      }
      
      // Add SMS for high/critical alerts if user has SMS enabled
      if ((severity === 'high' || severity === 'critical') && 
          user.preferences.notifications.sms && user.phone) {
        methods.push('sms');
      }

      return {
        userId: user._id,
        notificationMethod: methods,
        status: 'pending'
      };
    });
  }

  const alert = await Alert.create({
    predictionId,
    type,
    severity,
    title,
    message,
    location,
    affectedUsers,
    data,
    priority,
    expiresAt
  });

  // Populate alert for response and notifications
  await alert.populate('predictionId');
  await alert.populate('affectedUsers.userId', 'firstName lastName email phone preferences');

  // Send notifications
  await sendAlertNotifications(alert);

  // Emit real-time alert
  const io = req.app.get('io');
  if (io) {
    emitNewAlert(io, alert);
  }

  res.status(201).json({
    success: true,
    message: 'Alert created and notifications sent',
    data: {
      alert
    }
  });
});

// @desc    Update alert
// @route   PUT /api/alerts/:id
// @access  Private (Admin, Operator)
const updateAlert = asyncHandler(async (req, res) => {
  const alert = await Alert.findByIdAndUpdate(
    req.params.id,
    req.body,
    { new: true, runValidators: true }
  ).populate('predictionId')
   .populate('affectedUsers.userId', 'firstName lastName email');

  if (!alert) {
    return res.status(404).json({
      success: false,
      message: 'Alert not found'
    });
  }

  res.json({
    success: true,
    message: 'Alert updated successfully',
    data: {
      alert
    }
  });
});

// @desc    Acknowledge alert
// @route   PUT /api/alerts/:id/acknowledge
// @access  Private
const acknowledgeAlert = asyncHandler(async (req, res) => {
  const { notes } = req.body;
  const alert = await Alert.findById(req.params.id);

  if (!alert) {
    return res.status(404).json({
      success: false,
      message: 'Alert not found'
    });
  }

  // Check if user is in affected users or has admin/operator role
  const canAcknowledge = req.user.role === 'admin' || 
                        req.user.role === 'operator' ||
                        alert.affectedUsers.some(user => user.userId.toString() === req.user.id);

  if (!canAcknowledge) {
    return res.status(403).json({
      success: false,
      message: 'Not authorized to acknowledge this alert'
    });
  }

  await alert.acknowledge(req.user.id, notes);

  // Update affected user status
  const affectedUser = alert.affectedUsers.find(user => user.userId.toString() === req.user.id);
  if (affectedUser) {
    affectedUser.status = 'acknowledged';
    affectedUser.acknowledgedAt = new Date();
    await alert.save();
  }

  res.json({
    success: true,
    message: 'Alert acknowledged successfully'
  });
});

// @desc    Resolve alert
// @route   PUT /api/alerts/:id/resolve
// @access  Private (Admin, Operator)
const resolveAlert = asyncHandler(async (req, res) => {
  const { resolution, notes } = req.body;
  const alert = await Alert.findById(req.params.id);

  if (!alert) {
    return res.status(404).json({
      success: false,
      message: 'Alert not found'
    });
  }

  await alert.resolve(req.user.id, resolution, notes);

  res.json({
    success: true,
    message: 'Alert resolved successfully'
  });
});

// @desc    Escalate alert
// @route   PUT /api/alerts/:id/escalate
// @access  Private (Admin, Operator)
const escalateAlert = asyncHandler(async (req, res) => {
  const { reason } = req.body;
  const alert = await Alert.findById(req.params.id);

  if (!alert) {
    return res.status(404).json({
      success: false,
      message: 'Alert not found'
    });
  }

  await alert.escalate(req.user.id, reason);

  // Send escalation notifications
  await sendEscalationNotifications(alert);

  res.json({
    success: true,
    message: 'Alert escalated successfully'
  });
});

// @desc    Delete alert
// @route   DELETE /api/alerts/:id
// @access  Private (Admin only)
const deleteAlert = asyncHandler(async (req, res) => {
  const alert = await Alert.findById(req.params.id);

  if (!alert) {
    return res.status(404).json({
      success: false,
      message: 'Alert not found'
    });
  }

  await alert.deleteOne();

  res.json({
    success: true,
    message: 'Alert deleted successfully'
  });
});

// @desc    Get alert statistics
// @route   GET /api/alerts/stats
// @access  Private
const getAlertStats = asyncHandler(async (req, res) => {
  const totalAlerts = await Alert.countDocuments();
  const activeAlerts = await Alert.countDocuments({ status: 'active' });
  const acknowledgedAlerts = await Alert.countDocuments({ status: 'acknowledged' });
  const resolvedAlerts = await Alert.countDocuments({ status: 'resolved' });

  // Severity distribution
  const severityDistribution = await Alert.aggregate([
    { $group: { _id: '$severity', count: { $sum: 1 } } }
  ]);

  // Type distribution
  const typeDistribution = await Alert.aggregate([
    { $group: { _id: '$type', count: { $sum: 1 } } }
  ]);

  // Recent alerts (last 24 hours)
  const twentyFourHoursAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);
  const recentAlerts = await Alert.countDocuments({
    createdAt: { $gte: twentyFourHoursAgo }
  });

  // Critical alerts
  const criticalAlerts = await Alert.countDocuments({
    severity: 'critical',
    status: { $in: ['active', 'acknowledged'] }
  });

  // Average response time (for resolved alerts)
  const responseTimeStats = await Alert.aggregate([
    {
      $match: {
        status: 'resolved',
        'resolvedBy.resolvedAt': { $exists: true }
      }
    },
    {
      $project: {
        responseTime: {
          $subtract: ['$resolvedBy.resolvedAt', '$createdAt']
        }
      }
    },
    {
      $group: {
        _id: null,
        avgResponseTime: { $avg: '$responseTime' },
        minResponseTime: { $min: '$responseTime' },
        maxResponseTime: { $max: '$responseTime' }
      }
    }
  ]);

  res.json({
    success: true,
    data: {
      overview: {
        totalAlerts,
        activeAlerts,
        acknowledgedAlerts,
        resolvedAlerts,
        recentAlerts,
        criticalAlerts
      },
      severityDistribution: severityDistribution.reduce((acc, curr) => {
        acc[curr._id] = curr.count;
        return acc;
      }, {}),
      typeDistribution: typeDistribution.reduce((acc, curr) => {
        acc[curr._id] = curr.count;
        return acc;
      }, {}),
      responseTime: responseTimeStats[0] || {
        avgResponseTime: 0,
        minResponseTime: 0,
        maxResponseTime: 0
      }
    }
  });
});

// Helper function to send alert notifications
const sendAlertNotifications = async (alert) => {
  for (const affectedUser of alert.affectedUsers) {
    const user = affectedUser.userId;
    const methods = affectedUser.notificationMethod;

    try {
      // Send email notification
      if (methods.includes('email') && user.email) {
        await sendAlertEmail(user.email, user.firstName, alert);
        affectedUser.status = 'sent';
        affectedUser.sentAt = new Date();
      }

      // Send SMS notification
      if (methods.includes('sms') && user.phone) {
        await sendSmsAlert(user.phone, alert.message, alert);
      }

      // Push notifications are handled by socket.io in real-time
    } catch (error) {
      console.error(`Failed to send notification to user ${user._id}:`, error);
      affectedUser.status = 'failed';
    }
  }

  await alert.save();
};

// Helper function to send escalation notifications
const sendEscalationNotifications = async (alert) => {
  // Notify admin users about escalation
  const adminUsers = await User.find({ 
    role: 'admin', 
    isActive: true,
    'preferences.notifications.email': true
  });

  for (const admin of adminUsers) {
    try {
      await sendAlertEmail(
        admin.email, 
        admin.firstName, 
        {
          ...alert.toObject(),
          title: `ESCALATED: ${alert.title}`,
          message: `Alert has been escalated to level ${alert.escalationLevel}. ${alert.message}`
        }
      );
    } catch (error) {
      console.error(`Failed to send escalation notification to admin ${admin._id}:`, error);
    }
  }
};

module.exports = {
  getAlerts,
  getUserAlerts,
  getAlert,
  createAlert,
  updateAlert,
  acknowledgeAlert,
  resolveAlert,
  escalateAlert,
  deleteAlert,
  getAlertStats
};