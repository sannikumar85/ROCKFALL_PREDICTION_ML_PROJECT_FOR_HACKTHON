import { useCallback } from 'react';
import { useSocket as useSocketContext } from '../context/SocketContext';

/**
 * Custom hook for Socket.io integration with enhanced features
 */
export const useSocket = () => {
  const { socket, connected, emit, subscribe } = useSocketContext();

  // Enhanced emit with error handling
  const emitWithCallback = useCallback((event, data, callback) => {
    if (socket && connected) {
      socket.emit(event, data, callback);
    } else if (callback) {
      callback(new Error('Socket not connected'));
    }
  }, [socket, connected]);

  return {
    socket,
    connected,
    emit,
    emitWithCallback,
    subscribe
  };
};

/**
 * Hook for dashboard real-time updates
 */
export const useDashboard = () => {
  const { socket, connected, emit, subscribe } = useSocketContext();

  const subscribeToDashboard = useCallback(() => {
    if (socket && connected) {
      emit('subscribe_dashboard');
    }
  }, [socket, connected, emit]);

  const unsubscribeFromDashboard = useCallback(() => {
    if (socket && connected) {
      emit('unsubscribe_dashboard');
    }
  }, [socket, connected, emit]);

  return {
    subscribeToDashboard,
    unsubscribeFromDashboard,
    subscribe
  };
};

/**
 * Hook for alert management
 */
export const useAlerts = () => {
  const { socket, connected, emit } = useSocketContext();

  const acknowledgeAlert = useCallback((alertId, notes = '') => {
    if (socket && connected) {
      emit('acknowledge_alert', { alertId, notes });
    }
  }, [socket, connected, emit]);

  const resolveAlert = useCallback((alertId, resolution, notes = '') => {
    if (socket && connected) {
      emit('resolve_alert', { alertId, resolution, notes });
    }
  }, [socket, connected, emit]);

  const joinLocation = useCallback((locationId) => {
    if (socket && connected) {
      emit('join_location', locationId);
    }
  }, [socket, connected, emit]);

  const leaveLocation = useCallback((locationId) => {
    if (socket && connected) {
      emit('leave_location', locationId);
    }
  }, [socket, connected, emit]);

  return {
    acknowledgeAlert,
    resolveAlert,
    joinLocation,
    leaveLocation
  };
};

/**
 * Hook for sensor data subscription
 */
export const useSensorData = () => {
  const { socket, connected, emit } = useSocketContext();

  const subscribeToSensors = useCallback((sensorIds) => {
    if (socket && connected) {
      emit('subscribe_sensor_data', sensorIds);
    }
  }, [socket, connected, emit]);

  return {
    subscribeToSensors
  };
};

/**
 * Hook for prediction updates
 */
export const usePredictions = () => {
  const { socket, connected, emit } = useSocketContext();

  const requestPredictionUpdate = useCallback((predictionId) => {
    if (socket && connected) {
      emit('request_prediction_update', predictionId);
    }
  }, [socket, connected, emit]);

  return {
    requestPredictionUpdate
  };
};

/**
 * Hook for user activity tracking
 */
export const useUserActivity = () => {
  const { socket, connected, emit } = useSocketContext();

  const sendActivity = useCallback((activity) => {
    if (socket && connected) {
      emit('user_activity', { activity });
    }
  }, [socket, connected, emit]);

  return {
    sendActivity
  };
};

export default useSocket;