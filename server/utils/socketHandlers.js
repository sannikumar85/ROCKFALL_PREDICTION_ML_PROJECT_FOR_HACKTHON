const Alert = require('../models/Alert');
const Prediction = require('../models/Prediction');
const SensorData = require('../models/SensorData');

// Socket.io event handlers
const socketHandlers = (socket, io) => {
  console.log(`🔌 Socket connected: ${socket.id} (User: ${socket.userId})`);

  // Join user to their personal room
  socket.join(`user_${socket.userId}`);
  
  // Join user to their role-based room
  if (socket.user.role) {
    socket.join(`role_${socket.user.role}`);
  }

  // Handle joining location-based rooms
  socket.on('join_location', (locationId) => {
    socket.join(`location_${locationId}`);
    console.log(`User ${socket.userId} joined location room: ${locationId}`);
    
    socket.emit('joined_location', {
      locationId,
      message: 'Successfully joined location updates'
    });
  });

  // Handle leaving location-based rooms
  socket.on('leave_location', (locationId) => {
    socket.leave(`location_${locationId}`);
    console.log(`User ${socket.userId} left location room: ${locationId}`);
    
    socket.emit('left_location', {
      locationId,
      message: 'Left location updates'
    });
  });

  // Handle alert acknowledgment
  socket.on('acknowledge_alert', async (data) => {
    try {
      const { alertId, notes } = data;
      const alert = await Alert.findById(alertId);
      
      if (!alert) {
        socket.emit('error', { message: 'Alert not found' });
        return;
      }

      // Check if user is in affected users list
      const userInAlert = alert.affectedUsers.some(
        user => user.userId.toString() === socket.userId
      );

      if (!userInAlert && socket.user.role !== 'admin') {
        socket.emit('error', { message: 'Not authorized to acknowledge this alert' });
        return;
      }

      // Acknowledge the alert
      await alert.acknowledge(socket.userId, notes);
      
      // Emit acknowledgment to all users in the alert
      alert.affectedUsers.forEach(affectedUser => {
        io.to(`user_${affectedUser.userId}`).emit('alert_acknowledged', {
          alertId: alert._id,
          acknowledgedBy: {
            id: socket.userId,
            name: socket.user.fullName
          },
          acknowledgedAt: new Date(),
          notes
        });
      });

      // Emit to admin users
      io.to('role_admin').emit('alert_acknowledged', {
        alertId: alert._id,
        acknowledgedBy: {
          id: socket.userId,
          name: socket.user.fullName
        },
        acknowledgedAt: new Date(),
        notes
      });

      console.log(`Alert ${alertId} acknowledged by user ${socket.userId}`);
    } catch (error) {
      console.error('Error acknowledging alert:', error);
      socket.emit('error', { message: 'Failed to acknowledge alert' });
    }
  });

  // Handle alert resolution
  socket.on('resolve_alert', async (data) => {
    try {
      const { alertId, resolution, notes } = data;
      
      // Only admin and operators can resolve alerts
      if (!['admin', 'operator'].includes(socket.user.role)) {
        socket.emit('error', { message: 'Not authorized to resolve alerts' });
        return;
      }

      const alert = await Alert.findById(alertId);
      if (!alert) {
        socket.emit('error', { message: 'Alert not found' });
        return;
      }

      // Resolve the alert
      await alert.resolve(socket.userId, resolution, notes);
      
      // Emit resolution to all affected users
      alert.affectedUsers.forEach(affectedUser => {
        io.to(`user_${affectedUser.userId}`).emit('alert_resolved', {
          alertId: alert._id,
          resolvedBy: {
            id: socket.userId,
            name: socket.user.fullName
          },
          resolvedAt: new Date(),
          resolution,
          notes
        });
      });

      // Emit to all admin/operator users
      io.to('role_admin').emit('alert_resolved', {
        alertId: alert._id,
        resolvedBy: {
          id: socket.userId,
          name: socket.user.fullName
        },
        resolution,
        notes
      });
      io.to('role_operator').emit('alert_resolved', {
        alertId: alert._id,
        resolvedBy: {
          id: socket.userId,
          name: socket.user.fullName
        },
        resolution,
        notes
      });

      console.log(`Alert ${alertId} resolved by user ${socket.userId}`);
    } catch (error) {
      console.error('Error resolving alert:', error);
      socket.emit('error', { message: 'Failed to resolve alert' });
    }
  });

  // Handle real-time dashboard updates request
  socket.on('subscribe_dashboard', async () => {
    try {
      // Send initial dashboard data
      const recentAlerts = await Alert.find({
        status: { $in: ['active', 'acknowledged'] }
      })
      .sort({ createdAt: -1 })
      .limit(10)
      .populate('predictionId');

      const recentPredictions = await Prediction.find()
        .sort({ createdAt: -1 })
        .limit(5)
        .populate('uploadedBy', 'firstName lastName');

      socket.emit('dashboard_data', {
        alerts: recentAlerts,
        predictions: recentPredictions,
        timestamp: new Date()
      });

      // Join dashboard updates room
      socket.join('dashboard_updates');
      console.log(`User ${socket.userId} subscribed to dashboard updates`);
      
    } catch (error) {
      console.error('Error subscribing to dashboard:', error);
      socket.emit('error', { message: 'Failed to subscribe to dashboard updates' });
    }
  });

  // Handle unsubscribe from dashboard updates
  socket.on('unsubscribe_dashboard', () => {
    socket.leave('dashboard_updates');
    console.log(`User ${socket.userId} unsubscribed from dashboard updates`);
  });

  // Handle sensor data subscription
  socket.on('subscribe_sensor_data', (sensorIds) => {
    try {
      // Leave previous sensor rooms
      const rooms = Array.from(socket.rooms);
      rooms.forEach(room => {
        if (room.startsWith('sensor_')) {
          socket.leave(room);
        }
      });

      // Join new sensor rooms
      if (Array.isArray(sensorIds)) {
        sensorIds.forEach(sensorId => {
          socket.join(`sensor_${sensorId}`);
        });
        console.log(`User ${socket.userId} subscribed to sensors:`, sensorIds);
        
        socket.emit('sensor_subscription_updated', {
          sensors: sensorIds,
          message: 'Subscribed to sensor data updates'
        });
      }
    } catch (error) {
      console.error('Error subscribing to sensor data:', error);
      socket.emit('error', { message: 'Failed to subscribe to sensor data' });
    }
  });

  // Handle typing/activity indicators
  socket.on('user_activity', (data) => {
    socket.broadcast.emit('user_activity', {
      userId: socket.userId,
      userName: socket.user.fullName,
      activity: data.activity,
      timestamp: new Date()
    });
  });

  // Handle custom events for specific features
  socket.on('request_prediction_update', async (predictionId) => {
    try {
      const prediction = await Prediction.findById(predictionId)
        .populate('uploadedBy', 'firstName lastName');
      
      if (prediction) {
        socket.emit('prediction_update', prediction);
      } else {
        socket.emit('error', { message: 'Prediction not found' });
      }
    } catch (error) {
      console.error('Error fetching prediction update:', error);
      socket.emit('error', { message: 'Failed to get prediction update' });
    }
  });

  // Handle disconnect
  socket.on('disconnect', (reason) => {
    console.log(`🔌 User ${socket.userId} disconnected: ${reason}`);
    
    // Broadcast user disconnection to relevant rooms
    socket.broadcast.emit('user_disconnected', {
      userId: socket.userId,
      userName: socket.user.fullName,
      timestamp: new Date()
    });
  });

  // Handle connection errors
  socket.on('error', (error) => {
    console.error(`Socket error for user ${socket.userId}:`, error);
  });
};

// Utility functions for emitting events from other parts of the application
const emitNewAlert = (io, alert) => {
  // Emit to all affected users
  alert.affectedUsers.forEach(affectedUser => {
    io.to(`user_${affectedUser.userId}`).emit('new_alert', alert);
  });

  // Emit to admin users
  io.to('role_admin').emit('new_alert', alert);
  
  // Emit to dashboard subscribers
  io.to('dashboard_updates').emit('dashboard_alert', alert);
  
  // Emit to location-based rooms if location exists
  if (alert.location && alert.location.coordinates) {
    io.to(`location_${alert.location._id}`).emit('location_alert', alert);
  }
};

const emitNewPrediction = (io, prediction) => {
  // Emit to dashboard subscribers
  io.to('dashboard_updates').emit('new_prediction', prediction);
  
  // Emit to admin and operator users
  io.to('role_admin').emit('new_prediction', prediction);
  io.to('role_operator').emit('new_prediction', prediction);
};

const emitSensorData = (io, sensorId, data) => {
  // Emit to sensor subscribers
  io.to(`sensor_${sensorId}`).emit('sensor_data_update', {
    sensorId,
    data,
    timestamp: new Date()
  });
  
  // Emit to dashboard if it's critical data
  if (data.flags && (data.flags.anomaly || data.flags.outOfRange)) {
    io.to('dashboard_updates').emit('sensor_anomaly', {
      sensorId,
      data,
      timestamp: new Date()
    });
  }
};

module.exports = socketHandlers;
module.exports.emitNewAlert = emitNewAlert;
module.exports.emitNewPrediction = emitNewPrediction;
module.exports.emitSensorData = emitSensorData;