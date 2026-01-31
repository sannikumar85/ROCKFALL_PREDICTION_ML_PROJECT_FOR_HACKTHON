const User = require('../models/User');
const Alert = require('../models/Alert');
const emailService = require('./email');
const smsService = require('./sms');
const socketService = require('./socketHandlers');

// @desc    Send notification to user
const sendNotification = async (notificationData) => {
    try {
        const {
            userId,
            type,
            level = 'info',
            title,
            message,
            data = {},
            channels = ['in-app', 'email'] // default channels
        } = notificationData;

        // Get user information
        const user = await User.findById(userId);
        if (!user) {
            console.error('User not found for notification:', userId);
            return;
        }

        // Create alert record in database
        const alert = await Alert.create({
            user: userId,
            type,
            level,
            title,
            message,
            data,
            isRead: false,
            createdAt: new Date()
        });

        // Send in-app notification via WebSocket
        if (channels.includes('in-app')) {
            try {
                await socketService.sendToUser(userId, 'notification', {
                    id: alert._id,
                    type,
                    level,
                    title,
                    message,
                    data,
                    timestamp: alert.createdAt
                });
            } catch (error) {
                console.error('Error sending in-app notification:', error);
            }
        }

        // Send email notification
        if (channels.includes('email') && user.email && user.notificationPreferences?.email !== false) {
            try {
                await emailService.sendAlert({
                    to: user.email,
                    userName: user.name,
                    alert: {
                        title,
                        message,
                        level,
                        type,
                        timestamp: alert.createdAt
                    }
                });
            } catch (error) {
                console.error('Error sending email notification:', error);
            }
        }

        // Send SMS notification for critical alerts
        if (channels.includes('sms') && user.phone && 
            (level === 'critical' || level === 'emergency') && 
            user.notificationPreferences?.sms !== false) {
            try {
                await smsService.sendAlert({
                    to: user.phone,
                    message: `${title}: ${message}`
                });
            } catch (error) {
                console.error('Error sending SMS notification:', error);
            }
        }

        console.log(`Notification sent to user ${userId}:`, title);
        return alert;
    } catch (error) {
        console.error('Error sending notification:', error);
        throw error;
    }
};

// @desc    Send bulk notifications to multiple users
const sendBulkNotification = async (userIds, notificationData) => {
    try {
        const promises = userIds.map(userId => 
            sendNotification({
                ...notificationData,
                userId
            })
        );

        const results = await Promise.allSettled(promises);
        
        const successful = results.filter(result => result.status === 'fulfilled').length;
        const failed = results.filter(result => result.status === 'rejected').length;

        console.log(`Bulk notification sent: ${successful} successful, ${failed} failed`);
        
        return {
            successful,
            failed,
            results
        };
    } catch (error) {
        console.error('Error sending bulk notifications:', error);
        throw error;
    }
};

// @desc    Send system-wide notification to all users
const sendSystemNotification = async (notificationData, filters = {}) => {
    try {
        let query = {};
        
        // Apply filters
        if (filters.role) {
            query.role = filters.role;
        }
        if (filters.isActive !== undefined) {
            query.isActive = filters.isActive;
        }

        const users = await User.find(query, '_id');
        const userIds = users.map(user => user._id);

        return await sendBulkNotification(userIds, notificationData);
    } catch (error) {
        console.error('Error sending system notification:', error);
        throw error;
    }
};

// @desc    Send rockfall prediction alert
const sendRockfallAlert = async (prediction, users = null) => {
    try {
        const { riskLevel, confidence, location, image } = prediction;
        
        let level = 'info';
        let channels = ['in-app', 'email'];
        
        // Determine alert level and channels based on risk
        switch (riskLevel.toLowerCase()) {
            case 'high':
                level = 'warning';
                channels = ['in-app', 'email', 'sms'];
                break;
            case 'critical':
                level = 'critical';
                channels = ['in-app', 'email', 'sms'];
                break;
            case 'emergency':
                level = 'emergency';
                channels = ['in-app', 'email', 'sms'];
                break;
        }

        const notificationData = {
            type: 'rockfall_prediction',
            level,
            title: `Rockfall Risk Alert - ${riskLevel.toUpperCase()}`,
            message: `A ${riskLevel} risk rockfall has been detected at ${location} with ${Math.round(confidence * 100)}% confidence.`,
            data: {
                predictionId: prediction._id,
                riskLevel,
                confidence,
                location,
                image,
                timestamp: prediction.createdAt
            }
        };

        if (users && users.length > 0) {
            return await sendBulkNotification(users, notificationData);
        } else {
            // Send to all active users for high risk alerts
            if (['high', 'critical', 'emergency'].includes(riskLevel.toLowerCase())) {
                return await sendSystemNotification(notificationData, { isActive: true });
            }
        }
    } catch (error) {
        console.error('Error sending rockfall alert:', error);
        throw error;
    }
};

// @desc    Mark notification as read
const markAsRead = async (notificationId, userId) => {
    try {
        const alert = await Alert.findOneAndUpdate(
            { _id: notificationId, user: userId },
            { isRead: true, readAt: new Date() },
            { new: true }
        );

        if (alert) {
            // Notify via WebSocket
            await socketService.sendToUser(userId, 'notification_read', {
                notificationId: alert._id
            });
        }

        return alert;
    } catch (error) {
        console.error('Error marking notification as read:', error);
        throw error;
    }
};

// @desc    Mark all notifications as read for a user
const markAllAsRead = async (userId) => {
    try {
        const result = await Alert.updateMany(
            { user: userId, isRead: false },
            { isRead: true, readAt: new Date() }
        );

        // Notify via WebSocket
        await socketService.sendToUser(userId, 'notifications_all_read', {
            count: result.modifiedCount
        });

        return result;
    } catch (error) {
        console.error('Error marking all notifications as read:', error);
        throw error;
    }
};

// @desc    Get notification preferences for user
const getNotificationPreferences = async (userId) => {
    try {
        const user = await User.findById(userId, 'notificationPreferences');
        return user?.notificationPreferences || {
            email: true,
            sms: false,
            inApp: true,
            rockfallAlerts: true,
            systemAlerts: true,
            maintenanceAlerts: false
        };
    } catch (error) {
        console.error('Error getting notification preferences:', error);
        throw error;
    }
};

// @desc    Update notification preferences for user
const updateNotificationPreferences = async (userId, preferences) => {
    try {
        const user = await User.findByIdAndUpdate(
            userId,
            { notificationPreferences: preferences },
            { new: true, runValidators: true }
        );

        return user?.notificationPreferences;
    } catch (error) {
        console.error('Error updating notification preferences:', error);
        throw error;
    }
};

module.exports = {
    sendNotification,
    sendBulkNotification,
    sendSystemNotification,
    sendRockfallAlert,
    markAsRead,
    markAllAsRead,
    getNotificationPreferences,
    updateNotificationPreferences
};