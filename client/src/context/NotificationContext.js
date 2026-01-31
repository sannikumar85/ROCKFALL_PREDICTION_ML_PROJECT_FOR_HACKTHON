import React, { createContext, useContext, useState, useCallback } from 'react';
import { toast } from 'react-toastify';

const NotificationContext = createContext();

export const useNotification = () => {
  const context = useContext(NotificationContext);
  if (!context) {
    throw new Error('useNotification must be used within a NotificationProvider');
  }
  return context;
};

export const NotificationProvider = ({ children }) => {
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);

  const addNotification = useCallback((notification) => {
    const newNotification = {
      id: Date.now() + Math.random(),
      timestamp: new Date(),
      read: false,
      ...notification
    };

    setNotifications(prev => [newNotification, ...prev]);
    setUnreadCount(prev => prev + 1);

    // Show toast based on type
    switch (notification.type) {
      case 'danger':
      case 'high':
        toast.error(notification.message);
        break;
      case 'warning':
      case 'medium':
        toast.warn(notification.message);
        break;
      case 'success':
      case 'low':
        toast.success(notification.message);
        break;
      default:
        toast.info(notification.message);
    }

    return newNotification;
  }, []);

  const markAsRead = useCallback((id) => {
    setNotifications(prev => 
      prev.map(notification => 
        notification.id === id 
          ? { ...notification, read: true }
          : notification
      )
    );
    setUnreadCount(prev => Math.max(0, prev - 1));
  }, []);

  const markAllAsRead = useCallback(() => {
    setNotifications(prev => 
      prev.map(notification => ({ ...notification, read: true }))
    );
    setUnreadCount(0);
  }, []);

  const removeNotification = useCallback((id) => {
    setNotifications(prev => {
      const notification = prev.find(n => n.id === id);
      if (notification && !notification.read) {
        setUnreadCount(current => Math.max(0, current - 1));
      }
      return prev.filter(n => n.id !== id);
    });
  }, []);

  const clearAll = useCallback(() => {
    setNotifications([]);
    setUnreadCount(0);
  }, []);

  // Predefined notification types for rockfall system
  const notifyRockfallDetection = useCallback((result) => {
    const riskLevel = result.risk_level || 'low';
    const confidence = result.confidence || 0;
    
    return addNotification({
      type: riskLevel,
      title: 'Rockfall Detection Result',
      message: `${riskLevel.toUpperCase()} risk detected with ${(confidence * 100).toFixed(1)}% confidence`,
      data: result,
      category: 'detection'
    });
  }, [addNotification]);

  const notifySystemAlert = useCallback((message, type = 'info') => {
    return addNotification({
      type,
      title: 'System Alert',
      message,
      category: 'system'
    });
  }, [addNotification]);

  const notifyProcessingStatus = useCallback((status, imageId) => {
    return addNotification({
      type: 'info',
      title: 'Image Processing',
      message: `Image processing ${status}`,
      data: { imageId, status },
      category: 'processing'
    });
  }, [addNotification]);

  const value = {
    notifications,
    unreadCount,
    addNotification,
    markAsRead,
    markAllAsRead,
    removeNotification,
    clearAll,
    // Specialized methods
    notifyRockfallDetection,
    notifySystemAlert,
    notifyProcessingStatus
  };

  return (
    <NotificationContext.Provider value={value}>
      {children}
    </NotificationContext.Provider>
  );
};