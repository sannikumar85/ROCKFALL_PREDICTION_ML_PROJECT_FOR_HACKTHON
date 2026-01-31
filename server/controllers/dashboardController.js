const Prediction = require('../models/Prediction');
const Alert = require('../models/Alert');
const Sensor = require('../models/Sensor');
const User = require('../models/User');
const { validationResult } = require('express-validator');

// @desc    Get dashboard overview data
// @route   GET /api/dashboard
// @access  Private
exports.getDashboardOverview = async (req, res) => {
    try {
        const userId = req.user.id;
        const userRole = req.user.role;
        
        // Base query - admins see all data, users see only their own
        const userFilter = userRole === 'admin' ? {} : { user: userId };
        
        // Get recent predictions (last 7 days)
        const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
        const recentPredictions = await Prediction.find({
            ...userFilter,
            createdAt: { $gte: sevenDaysAgo }
        }).sort({ createdAt: -1 }).limit(10);
        
        // Get prediction statistics
        const predictionStats = await Prediction.aggregate([
            { $match: { ...userFilter, createdAt: { $gte: sevenDaysAgo } } },
            {
                $group: {
                    _id: '$riskLevel',
                    count: { $sum: 1 },
                    avgConfidence: { $avg: '$confidence' }
                }
            }
        ]);
        
        // Get alert statistics
        const alertStats = await Alert.aggregate([
            { $match: { ...userFilter, createdAt: { $gte: sevenDaysAgo } } },
            {
                $group: {
                    _id: '$level',
                    count: { $sum: 1 }
                }
            }
        ]);
        
        // Get sensor statistics
        const sensorStats = await Sensor.aggregate([
            { $match: userFilter },
            {
                $group: {
                    _id: '$status',
                    count: { $sum: 1 }
                }
            }
        ]);
        
        // Get unread alerts count
        const unreadAlerts = await Alert.countDocuments({
            ...userFilter,
            isRead: false
        });
        
        // Format statistics for response
        const formatStats = (stats, defaultKeys) => {
            const result = {};
            defaultKeys.forEach(key => result[key] = 0);
            stats.forEach(stat => {
                if (stat._id) result[stat._id] = stat.count;
            });
            return result;
        };
        
        const dashboardData = {
            summary: {
                totalPredictions: recentPredictions.length,
                unreadAlerts,
                activeSensors: sensorStats.find(s => s._id === 'active')?.count || 0,
                totalSensors: sensorStats.reduce((sum, s) => sum + s.count, 0)
            },
            predictions: {
                recent: recentPredictions.map(p => ({
                    id: p._id,
                    riskLevel: p.riskLevel,
                    confidence: p.confidence,
                    location: p.location,
                    createdAt: p.createdAt
                })),
                stats: formatStats(predictionStats, ['low', 'medium', 'high', 'critical'])
            },
            alerts: {
                stats: formatStats(alertStats, ['info', 'warning', 'error', 'critical'])
            },
            sensors: {
                stats: formatStats(sensorStats, ['active', 'inactive', 'maintenance', 'error'])
            }
        };
        
        res.json({
            success: true,
            data: dashboardData
        });
    } catch (error) {
        console.error('Error fetching dashboard overview:', error);
        res.status(500).json({
            success: false,
            message: 'Server error'
        });
    }
};

// @desc    Get dashboard analytics data
// @route   GET /api/dashboard/analytics
// @access  Private
exports.getDashboardAnalytics = async (req, res) => {
    try {
        const { period = '7d', type = 'predictions' } = req.query;
        const userId = req.user.id;
        const userRole = req.user.role;
        
        // Calculate date range
        let daysBack = 7;
        switch (period) {
            case '24h': daysBack = 1; break;
            case '7d': daysBack = 7; break;
            case '30d': daysBack = 30; break;
            case '90d': daysBack = 90; break;
            default: daysBack = 7;
        }
        
        const startDate = new Date(Date.now() - daysBack * 24 * 60 * 60 * 1000);
        const userFilter = userRole === 'admin' ? {} : { user: userId };
        
        let analyticsData = {};
        
        if (type === 'predictions' || type === 'all') {
            // Prediction trends over time
            const predictionTrends = await Prediction.aggregate([
                {
                    $match: {
                        ...userFilter,
                        createdAt: { $gte: startDate }
                    }
                },
                {
                    $group: {
                        _id: {
                            date: {
                                $dateToString: {
                                    format: daysBack <= 1 ? '%Y-%m-%d %H:00' : '%Y-%m-%d',
                                    date: '$createdAt'
                                }
                            },
                            riskLevel: '$riskLevel'
                        },
                        count: { $sum: 1 },
                        avgConfidence: { $avg: '$confidence' }
                    }
                },
                {
                    $sort: { '_id.date': 1 }
                }
            ]);
            
            analyticsData.predictions = {
                trends: predictionTrends,
                summary: {
                    total: predictionTrends.reduce((sum, item) => sum + item.count, 0),
                    avgConfidence: predictionTrends.length > 0 
                        ? predictionTrends.reduce((sum, item) => sum + item.avgConfidence, 0) / predictionTrends.length 
                        : 0
                }
            };
        }
        
        if (type === 'alerts' || type === 'all') {
            // Alert trends over time
            const alertTrends = await Alert.aggregate([
                {
                    $match: {
                        ...userFilter,
                        createdAt: { $gte: startDate }
                    }
                },
                {
                    $group: {
                        _id: {
                            date: {
                                $dateToString: {
                                    format: daysBack <= 1 ? '%Y-%m-%d %H:00' : '%Y-%m-%d',
                                    date: '$createdAt'
                                }
                            },
                            level: '$level'
                        },
                        count: { $sum: 1 }
                    }
                },
                {
                    $sort: { '_id.date': 1 }
                }
            ]);
            
            analyticsData.alerts = {
                trends: alertTrends,
                summary: {
                    total: alertTrends.reduce((sum, item) => sum + item.count, 0)
                }
            };
        }
        
        if (type === 'sensors' || type === 'all') {
            // Sensor performance data
            const sensorPerformance = await Sensor.aggregate([
                { $match: userFilter },
                {
                    $project: {
                        name: 1,
                        type: 1,
                        status: 1,
                        location: 1,
                        readingsCount: { $size: { $ifNull: ['$readings', []] } },
                        lastReading: 1,
                        uptime: {
                            $cond: {
                                if: { $and: ['$lastReading', { $eq: ['$status', 'active'] }] },
                                then: {
                                    $subtract: [
                                        new Date(),
                                        { $ifNull: ['$lastMaintenance', '$createdAt'] }
                                    ]
                                },
                                else: 0
                            }
                        }
                    }
                }
            ]);
            
            analyticsData.sensors = {
                performance: sensorPerformance,
                summary: {
                    total: sensorPerformance.length,
                    active: sensorPerformance.filter(s => s.status === 'active').length,
                    avgReadings: sensorPerformance.reduce((sum, s) => sum + s.readingsCount, 0) / sensorPerformance.length || 0
                }
            };
        }
        
        res.json({
            success: true,
            data: analyticsData,
            meta: {
                period,
                type,
                startDate,
                endDate: new Date()
            }
        });
    } catch (error) {
        console.error('Error fetching dashboard analytics:', error);
        res.status(500).json({
            success: false,
            message: 'Server error'
        });
    }
};

// @desc    Get real-time dashboard data
// @route   GET /api/dashboard/realtime
// @access  Private
exports.getRealtimeData = async (req, res) => {
    try {
        const userId = req.user.id;
        const userRole = req.user.role;
        const userFilter = userRole === 'admin' ? {} : { user: userId };
        
        // Get latest predictions (last 30 minutes)
        const thirtyMinutesAgo = new Date(Date.now() - 30 * 60 * 1000);
        const recentPredictions = await Prediction.find({
            ...userFilter,
            createdAt: { $gte: thirtyMinutesAgo }
        }).sort({ createdAt: -1 }).limit(5);
        
        // Get active alerts
        const activeAlerts = await Alert.find({
            ...userFilter,
            isRead: false,
            level: { $in: ['warning', 'error', 'critical'] }
        }).sort({ createdAt: -1 }).limit(10);
        
        // Get sensor status summary
        const sensorStatus = await Sensor.aggregate([
            { $match: userFilter },
            {
                $project: {
                    name: 1,
                    status: 1,
                    lastReading: 1,
                    isOnline: {
                        $cond: {
                            if: {
                                $and: [
                                    { $ne: ['$lastReading', null] },
                                    { $gte: ['$lastReading', new Date(Date.now() - 5 * 60 * 1000)] }
                                ]
                            },
                            then: true,
                            else: false
                        }
                    }
                }
            }
        ]);
        
        // Calculate system health score
        const totalSensors = sensorStatus.length;
        const onlineSensors = sensorStatus.filter(s => s.isOnline).length;
        const criticalAlerts = activeAlerts.filter(a => a.level === 'critical').length;
        
        let healthScore = 100;
        if (totalSensors > 0) {
            healthScore = Math.round((onlineSensors / totalSensors) * 100);
        }
        if (criticalAlerts > 0) {
            healthScore = Math.max(0, healthScore - (criticalAlerts * 20));
        }
        
        const realtimeData = {
            timestamp: new Date(),
            systemHealth: {
                score: healthScore,
                status: healthScore >= 80 ? 'good' : healthScore >= 60 ? 'warning' : 'critical',
                sensors: {
                    total: totalSensors,
                    online: onlineSensors,
                    offline: totalSensors - onlineSensors
                }
            },
            recentActivity: {
                predictions: recentPredictions.map(p => ({
                    id: p._id,
                    riskLevel: p.riskLevel,
                    confidence: p.confidence,
                    location: p.location,
                    createdAt: p.createdAt
                })),
                alerts: activeAlerts.map(a => ({
                    id: a._id,
                    type: a.type,
                    level: a.level,
                    title: a.title,
                    message: a.message,
                    createdAt: a.createdAt
                }))
            },
            sensors: sensorStatus
        };
        
        res.json({
            success: true,
            data: realtimeData
        });
    } catch (error) {
        console.error('Error fetching realtime dashboard data:', error);
        res.status(500).json({
            success: false,
            message: 'Server error'
        });
    }
};

// @desc    Get dashboard alerts
// @route   GET /api/dashboard/alerts
// @access  Private
exports.getDashboardAlerts = async (req, res) => {
    try {
        const { level, type, limit = 20, page = 1 } = req.query;
        const userId = req.user.id;
        const userRole = req.user.role;
        
        let filter = userRole === 'admin' ? {} : { user: userId };
        
        // Add filters
        if (level) {
            filter.level = level;
        }
        if (type) {
            filter.type = type;
        }
        
        const skip = (parseInt(page) - 1) * parseInt(limit);
        
        const alerts = await Alert.find(filter)
            .sort({ createdAt: -1 })
            .limit(parseInt(limit))
            .skip(skip)
            .populate('user', 'name email');
        
        const totalAlerts = await Alert.countDocuments(filter);
        
        res.json({
            success: true,
            count: alerts.length,
            total: totalAlerts,
            page: parseInt(page),
            pages: Math.ceil(totalAlerts / parseInt(limit)),
            data: alerts
        });
    } catch (error) {
        console.error('Error fetching dashboard alerts:', error);
        res.status(500).json({
            success: false,
            message: 'Server error'
        });
    }
};

// @desc    Get system statistics for admin dashboard
// @route   GET /api/dashboard/system-stats
// @access  Admin only
exports.getSystemStats = async (req, res) => {
    try {
        if (req.user.role !== 'admin') {
            return res.status(403).json({
                success: false,
                message: 'Access denied. Admin role required.'
            });
        }
        
        const today = new Date();
        const lastWeek = new Date(today.getTime() - 7 * 24 * 60 * 60 * 1000);
        const lastMonth = new Date(today.getTime() - 30 * 24 * 60 * 60 * 1000);
        
        // User statistics
        const userStats = await User.aggregate([
            {
                $group: {
                    _id: null,
                    total: { $sum: 1 },
                    active: { $sum: { $cond: [{ $eq: ['$isActive', true] }, 1, 0] } },
                    admins: { $sum: { $cond: [{ $eq: ['$role', 'admin'] }, 1, 0] } },
                    operators: { $sum: { $cond: [{ $eq: ['$role', 'operator'] }, 1, 0] } },
                    users: { $sum: { $cond: [{ $eq: ['$role', 'user'] }, 1, 0] } }
                }
            }
        ]);
        
        // Activity statistics
        const activityStats = {
            predictions: {
                total: await Prediction.countDocuments(),
                lastWeek: await Prediction.countDocuments({ createdAt: { $gte: lastWeek } }),
                lastMonth: await Prediction.countDocuments({ createdAt: { $gte: lastMonth } })
            },
            alerts: {
                total: await Alert.countDocuments(),
                lastWeek: await Alert.countDocuments({ createdAt: { $gte: lastWeek } }),
                lastMonth: await Alert.countDocuments({ createdAt: { $gte: lastMonth } }),
                unread: await Alert.countDocuments({ isRead: false })
            },
            sensors: {
                total: await Sensor.countDocuments(),
                active: await Sensor.countDocuments({ status: 'active' }),
                maintenance: await Sensor.countDocuments({ status: 'maintenance' }),
                error: await Sensor.countDocuments({ status: 'error' })
            }
        };
        
        const systemStats = {
            users: userStats[0] || {
                total: 0, active: 0, admins: 0, operators: 0, users: 0
            },
            activity: activityStats,
            timestamp: new Date()
        };
        
        res.json({
            success: true,
            data: systemStats
        });
    } catch (error) {
        console.error('Error fetching system stats:', error);
        res.status(500).json({
            success: false,
            message: 'Server error'
        });
    }
};

// Additional exports for route compatibility
exports.getDashboardStats = exports.getDashboardOverview;
exports.getRiskMap = exports.getDashboardAnalytics;
exports.getRecentActivity = exports.getRealtimeData;
exports.getSystemHealth = exports.getSystemStats;
exports.getAlertsSummary = exports.getDashboardAlerts;
exports.getPredictionsTrends = exports.getDashboardAnalytics;
exports.getSensorOverview = exports.getSystemStats;