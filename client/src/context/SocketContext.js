import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import io from 'socket.io-client';
import { useAuth } from './AuthContext';
import { useNotification } from './NotificationContext';

const SocketContext = createContext();

export const useSocket = () => {
  const context = useContext(SocketContext);
  if (!context) {
    throw new Error('useSocket must be used within a SocketProvider');
  }
  return context;
};

export const SocketProvider = ({ children }) => {
  const [socket, setSocket] = useState(null);
  const [connected, setConnected] = useState(false);
  const [reconnectAttempts, setReconnectAttempts] = useState(0);
  const [lastHeartbeat, setLastHeartbeat] = useState(null);
  
  const { user } = useAuth();
  const { notifyRockfallDetection, notifySystemAlert } = useNotification();

  // Enhanced connection setup
  useEffect(() => {
    if (user && user.token) {
      const serverUrl = process.env.REACT_APP_SERVER_URL || 'http://localhost:5000';
      
      const newSocket = io(serverUrl, {
        auth: {
          token: user.token || localStorage.getItem('token')
        },
        reconnection: true,
        reconnectionDelay: 1000,
        reconnectionAttempts: 5,
        timeout: 20000
      });

      // Connection events
      newSocket.on('connect', () => {
        console.log('✅ Connected to server');
        setConnected(true);
        setReconnectAttempts(0);
        setLastHeartbeat(new Date());
      });

      newSocket.on('disconnect', (reason) => {
        console.log('❌ Disconnected from server:', reason);
        setConnected(false);
      });

      newSocket.on('reconnect', (attemptNumber) => {
        console.log(`🔄 Reconnected after ${attemptNumber} attempts`);
        setConnected(true);
        setReconnectAttempts(0);
      });

      newSocket.on('reconnect_attempt', (attemptNumber) => {
        console.log(`🔄 Reconnection attempt ${attemptNumber}`);
        setReconnectAttempts(attemptNumber);
      });

      newSocket.on('reconnect_failed', () => {
        console.error('❌ Failed to reconnect after maximum attempts');
        notifySystemAlert('Connection failed. Please refresh the page.', 'danger');
      });

      // Alert events
      newSocket.on('new_alert', (alert) => {
        console.log('🚨 New alert received:', alert);
        notifyRockfallDetection({
          prediction: {
            result: alert.severity === 'critical' ? 'rockfall_detected' : 'risk_detected',
            confidence: alert.confidence || 0.8,
            riskLevel: alert.severity
          },
          alert
        });
      });

      newSocket.on('alert_acknowledged', (data) => {
        console.log('✅ Alert acknowledged:', data);
        notifySystemAlert(
          `Alert acknowledged by ${data.acknowledgedBy.name}`, 
          'success'
        );
      });

      newSocket.on('alert_resolved', (data) => {
        console.log('✅ Alert resolved:', data);
        notifySystemAlert(
          `Alert resolved by ${data.resolvedBy.name}`, 
          'success'
        );
      });

      // Prediction events
      newSocket.on('new_prediction', (prediction) => {
        console.log('🔍 New prediction:', prediction);
        notifyRockfallDetection({ prediction });
      });

      newSocket.on('prediction_update', (prediction) => {
        console.log('📊 Prediction updated:', prediction);
      });

      newSocket.on('processing_status', (data) => {
        console.log('⚙️ Processing status:', data);
        if (data.status === 'completed') {
          notifySystemAlert('Image processing completed', 'success');
        } else if (data.status === 'failed') {
          notifySystemAlert('Image processing failed', 'danger');
        }
      });

      // Dashboard events
      newSocket.on('dashboard_data', (data) => {
        console.log('📊 Dashboard data received:', data);
        setLastHeartbeat(new Date());
      });

      newSocket.on('dashboard_alert', (alert) => {
        console.log('📊 Dashboard alert:', alert);
      });

      // Sensor events
      newSocket.on('sensor_data_update', (data) => {
        console.log('📡 Sensor data update:', data);
      });

      newSocket.on('sensor_anomaly', (data) => {
        console.log('⚠️ Sensor anomaly detected:', data);
        notifySystemAlert(
          `Sensor anomaly detected: ${data.sensorId}`,
          'warning'
        );
      });

      // Location events
      newSocket.on('joined_location', (data) => {
        console.log('📍 Joined location:', data);
        notifySystemAlert(data.message, 'info');
      });

      newSocket.on('left_location', (data) => {
        console.log('📍 Left location:', data);
      });

      newSocket.on('location_alert', (alert) => {
        console.log('📍 Location-specific alert:', alert);
        notifyRockfallDetection({
          prediction: {
            result: 'location_alert',
            confidence: alert.confidence || 0.8
          },
          alert
        });
      });

      // User activity events
      newSocket.on('user_activity', (data) => {
        console.log('👤 User activity:', data);
      });

      newSocket.on('user_disconnected', (data) => {
        console.log('👤 User disconnected:', data);
      });

      // System events
      newSocket.on('system_alert', (data) => {
        console.log('🔔 System alert:', data);
        notifySystemAlert(data.message, data.type || 'info');
      });

      // Error handling
      newSocket.on('error', (error) => {
        console.error('❌ Socket error:', error);
        notifySystemAlert('Connection error occurred', 'danger');
      });

      newSocket.on('connect_error', (error) => {
        console.error('❌ Connection error:', error);
        if (error.message.includes('Authentication')) {
          notifySystemAlert('Authentication failed. Please login again.', 'danger');
        }
      });

      setSocket(newSocket);

      return () => {
        console.log('🔌 Cleaning up socket connection');
        newSocket.close();
      };
    } else {
      if (socket) {
        socket.close();
        setSocket(null);
        setConnected(false);
      }
    }
  }, [user, socket, notifyRockfallDetection, notifySystemAlert]);

  // Enhanced emit function with error handling
  const emit = useCallback((event, data, callback) => {
    if (socket && connected) {
      console.log(`📤 Emitting ${event}:`, data);
      if (callback) {
        socket.emit(event, data, callback);
      } else {
        socket.emit(event, data);
      }
    } else {
      console.warn(`⚠️ Cannot emit ${event}: Socket not connected`);
      if (callback) {
        callback(new Error('Socket not connected'));
      }
    }
  }, [socket, connected]);

  // Subscribe to events with cleanup
  const subscribe = useCallback((event, callback) => {
    if (socket) {
      console.log(`📥 Subscribing to ${event}`);
      socket.on(event, callback);
      return () => {
        console.log(`📥 Unsubscribing from ${event}`);
        socket.off(event, callback);
      };
    }
    return () => {};
  }, [socket]);

  // Connection status helper
  const getConnectionStatus = useCallback(() => {
    if (connected) return 'connected';
    if (reconnectAttempts > 0) return 'reconnecting';
    return 'disconnected';
  }, [connected, reconnectAttempts]);

  const value = {
    socket,
    connected,
    reconnectAttempts,
    lastHeartbeat,
    connectionStatus: getConnectionStatus(),
    emit,
    subscribe
  };

  return (
    <SocketContext.Provider value={value}>
      {children}
    </SocketContext.Provider>
  );
};