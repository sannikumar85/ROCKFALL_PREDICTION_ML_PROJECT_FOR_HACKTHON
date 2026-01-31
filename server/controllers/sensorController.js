const Sensor = require('../models/Sensor');
const { validationResult } = require('express-validator');
const { sendNotification } = require('../utils/notification');

// @desc    Get all sensors
// @route   GET /api/sensors
// @access  Private
exports.getSensors = async (req, res) => {
    try {
        const sensors = await Sensor.find({ user: req.user.id })
            .sort({ createdAt: -1 });
        
        res.json({
            success: true,
            count: sensors.length,
            data: sensors
        });
    } catch (error) {
        console.error('Error fetching sensors:', error);
        res.status(500).json({
            success: false,
            message: 'Server error'
        });
    }
};

// @desc    Get single sensor
// @route   GET /api/sensors/:id
// @access  Private
exports.getSensor = async (req, res) => {
    try {
        const sensor = await Sensor.findById(req.params.id);
        
        if (!sensor) {
            return res.status(404).json({
                success: false,
                message: 'Sensor not found'
            });
        }
        
        // Make sure user owns sensor
        if (sensor.user.toString() !== req.user.id) {
            return res.status(401).json({
                success: false,
                message: 'User not authorized'
            });
        }
        
        res.json({
            success: true,
            data: sensor
        });
    } catch (error) {
        console.error('Error fetching sensor:', error);
        
        if (error.name === 'CastError') {
            return res.status(404).json({
                success: false,
                message: 'Sensor not found'
            });
        }
        
        res.status(500).json({
            success: false,
            message: 'Server error'
        });
    }
};

// @desc    Create new sensor
// @route   POST /api/sensors
// @access  Private
exports.createSensor = async (req, res) => {
    try {
        // Check for validation errors
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({
                success: false,
                message: 'Validation error',
                errors: errors.array()
            });
        }

        const {
            name,
            type,
            location,
            coordinates,
            description,
            thresholds
        } = req.body;

        // Create sensor
        const sensor = await Sensor.create({
            user: req.user.id,
            name,
            type,
            location,
            coordinates,
            description,
            thresholds,
            status: 'active',
            lastReading: new Date()
        });

        res.status(201).json({
            success: true,
            data: sensor
        });
    } catch (error) {
        console.error('Error creating sensor:', error);
        res.status(500).json({
            success: false,
            message: 'Server error'
        });
    }
};

// @desc    Update sensor
// @route   PUT /api/sensors/:id
// @access  Private
exports.updateSensor = async (req, res) => {
    try {
        // Check for validation errors
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({
                success: false,
                message: 'Validation error',
                errors: errors.array()
            });
        }

        let sensor = await Sensor.findById(req.params.id);

        if (!sensor) {
            return res.status(404).json({
                success: false,
                message: 'Sensor not found'
            });
        }

        // Make sure user owns sensor
        if (sensor.user.toString() !== req.user.id) {
            return res.status(401).json({
                success: false,
                message: 'User not authorized'
            });
        }

        sensor = await Sensor.findByIdAndUpdate(
            req.params.id,
            {
                ...req.body,
                updatedAt: new Date()
            },
            {
                new: true,
                runValidators: true
            }
        );

        res.json({
            success: true,
            data: sensor
        });
    } catch (error) {
        console.error('Error updating sensor:', error);
        res.status(500).json({
            success: false,
            message: 'Server error'
        });
    }
};

// @desc    Delete sensor
// @route   DELETE /api/sensors/:id
// @access  Private
exports.deleteSensor = async (req, res) => {
    try {
        const sensor = await Sensor.findById(req.params.id);

        if (!sensor) {
            return res.status(404).json({
                success: false,
                message: 'Sensor not found'
            });
        }

        // Make sure user owns sensor
        if (sensor.user.toString() !== req.user.id) {
            return res.status(401).json({
                success: false,
                message: 'User not authorized'
            });
        }

        await sensor.deleteOne();

        res.json({
            success: true,
            message: 'Sensor deleted successfully'
        });
    } catch (error) {
        console.error('Error deleting sensor:', error);
        res.status(500).json({
            success: false,
            message: 'Server error'
        });
    }
};

// @desc    Update sensor data
// @route   POST /api/sensors/:id/data
// @access  Private
exports.updateSensorData = async (req, res) => {
    try {
        const { reading, timestamp, unit } = req.body;

        const sensor = await Sensor.findById(req.params.id);

        if (!sensor) {
            return res.status(404).json({
                success: false,
                message: 'Sensor not found'
            });
        }

        // Make sure user owns sensor
        if (sensor.user.toString() !== req.user.id) {
            return res.status(401).json({
                success: false,
                message: 'User not authorized'
            });
        }

        // Add new reading to sensor data
        const newReading = {
            value: reading,
            timestamp: timestamp || new Date(),
            unit: unit || sensor.unit
        };

        sensor.readings.push(newReading);
        sensor.lastReading = newReading.timestamp;
        sensor.lastValue = newReading.value;

        // Keep only last 1000 readings
        if (sensor.readings.length > 1000) {
            sensor.readings = sensor.readings.slice(-1000);
        }

        // Check thresholds and trigger alerts if needed
        await checkThresholds(sensor, newReading);

        await sensor.save();

        res.json({
            success: true,
            data: {
                sensor: sensor.name,
                reading: newReading,
                status: sensor.status
            }
        });
    } catch (error) {
        console.error('Error updating sensor data:', error);
        res.status(500).json({
            success: false,
            message: 'Server error'
        });
    }
};

// @desc    Get sensor readings
// @route   GET /api/sensors/:id/readings
// @access  Private
exports.getSensorReadings = async (req, res) => {
    try {
        const { limit = 100, startDate, endDate } = req.query;
        
        const sensor = await Sensor.findById(req.params.id);

        if (!sensor) {
            return res.status(404).json({
                success: false,
                message: 'Sensor not found'
            });
        }

        // Make sure user owns sensor
        if (sensor.user.toString() !== req.user.id) {
            return res.status(401).json({
                success: false,
                message: 'User not authorized'
            });
        }

        let readings = sensor.readings;

        // Filter by date range if provided
        if (startDate || endDate) {
            readings = readings.filter(reading => {
                const readingDate = new Date(reading.timestamp);
                if (startDate && readingDate < new Date(startDate)) return false;
                if (endDate && readingDate > new Date(endDate)) return false;
                return true;
            });
        }

        // Limit results
        readings = readings.slice(-parseInt(limit));

        res.json({
            success: true,
            count: readings.length,
            data: {
                sensor: {
                    id: sensor._id,
                    name: sensor.name,
                    type: sensor.type,
                    unit: sensor.unit
                },
                readings
            }
        });
    } catch (error) {
        console.error('Error fetching sensor readings:', error);
        res.status(500).json({
            success: false,
            message: 'Server error'
        });
    }
};

// @desc    Get sensor data
// @route   GET /api/sensors/:id/data
// @access  Private
exports.getSensorData = async (req, res) => {
    try {
        const sensor = await Sensor.findById(req.params.id);

        if (!sensor) {
            return res.status(404).json({
                success: false,
                message: 'Sensor not found'
            });
        }

        // Make sure user owns sensor or is admin
        if (sensor.user.toString() !== req.user.id && req.user.role !== 'admin') {
            return res.status(401).json({
                success: false,
                message: 'User not authorized'
            });
        }

        res.json({
            success: true,
            data: {
                sensor: {
                    id: sensor._id,
                    name: sensor.name,
                    type: sensor.type
                },
                readings: sensor.readings || []
            }
        });
    } catch (error) {
        console.error('Error fetching sensor data:', error);
        res.status(500).json({
            success: false,
            message: 'Server error'
        });
    }
};

// @desc    Add sensor data
// @route   POST /api/sensors/:id/data
// @access  Private (Operator/Admin)
exports.addSensorData = exports.updateSensorData;

// @desc    Get sensor status
// @route   GET /api/sensors/:id/status
// @access  Private
exports.getSensorStatus = async (req, res) => {
    try {
        const sensor = await Sensor.findById(req.params.id, 'name status lastReading lastValue');

        if (!sensor) {
            return res.status(404).json({
                success: false,
                message: 'Sensor not found'
            });
        }

        res.json({
            success: true,
            data: {
                id: sensor._id,
                name: sensor.name,
                status: sensor.status,
                lastReading: sensor.lastReading,
                lastValue: sensor.lastValue,
                isOnline: sensor.lastReading && (Date.now() - new Date(sensor.lastReading).getTime()) < 300000 // 5 minutes
            }
        });
    } catch (error) {
        console.error('Error fetching sensor status:', error);
        res.status(500).json({
            success: false,
            message: 'Server error'
        });
    }
};

// @desc    Update sensor status
// @route   PUT /api/sensors/:id/status
// @access  Private (Operator/Admin)
exports.updateSensorStatus = async (req, res) => {
    try {
        const { status } = req.body;
        
        if (!['active', 'inactive', 'maintenance', 'error'].includes(status)) {
            return res.status(400).json({
                success: false,
                message: 'Invalid status value'
            });
        }

        const sensor = await Sensor.findByIdAndUpdate(
            req.params.id,
            { status, updatedAt: new Date() },
            { new: true }
        );

        if (!sensor) {
            return res.status(404).json({
                success: false,
                message: 'Sensor not found'
            });
        }

        res.json({
            success: true,
            data: sensor
        });
    } catch (error) {
        console.error('Error updating sensor status:', error);
        res.status(500).json({
            success: false,
            message: 'Server error'
        });
    }
};

// @desc    Get sensor statistics
// @route   GET /api/sensors/stats
// @access  Private
exports.getSensorStats = async (req, res) => {
    try {
        const userId = req.user.role === 'admin' ? {} : { user: req.user.id };
        
        const stats = await Sensor.aggregate([
            { $match: userId },
            {
                $group: {
                    _id: null,
                    total: { $sum: 1 },
                    active: {
                        $sum: {
                            $cond: [{ $eq: ['$status', 'active'] }, 1, 0]
                        }
                    },
                    inactive: {
                        $sum: {
                            $cond: [{ $eq: ['$status', 'inactive'] }, 1, 0]
                        }
                    },
                    maintenance: {
                        $sum: {
                            $cond: [{ $eq: ['$status', 'maintenance'] }, 1, 0]
                        }
                    },
                    error: {
                        $sum: {
                            $cond: [{ $eq: ['$status', 'error'] }, 1, 0]
                        }
                    }
                }
            }
        ]);

        const result = stats[0] || {
            total: 0,
            active: 0,
            inactive: 0,
            maintenance: 0,
            error: 0
        };

        res.json({
            success: true,
            data: result
        });
    } catch (error) {
        console.error('Error fetching sensor stats:', error);
        res.status(500).json({
            success: false,
            message: 'Server error'
        });
    }
};

// @desc    Get maintenance schedule
// @route   GET /api/sensors/maintenance
// @access  Private
exports.getMaintenanceSchedule = async (req, res) => {
    try {
        const userId = req.user.role === 'admin' ? {} : { user: req.user.id };
        
        // Get sensors that need maintenance
        const maintenanceSensors = await Sensor.find({
            ...userId,
            $or: [
                { status: 'maintenance' },
                { lastMaintenance: { $lt: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000) } }, // 30 days ago
                { lastMaintenance: { $exists: false } }
            ]
        }).select('name type location status lastMaintenance createdAt');

        res.json({
            success: true,
            count: maintenanceSensors.length,
            data: maintenanceSensors.map(sensor => ({
                id: sensor._id,
                name: sensor.name,
                type: sensor.type,
                location: sensor.location,
                status: sensor.status,
                lastMaintenance: sensor.lastMaintenance,
                daysSinceLastMaintenance: sensor.lastMaintenance 
                    ? Math.floor((Date.now() - new Date(sensor.lastMaintenance).getTime()) / (24 * 60 * 60 * 1000))
                    : Math.floor((Date.now() - new Date(sensor.createdAt).getTime()) / (24 * 60 * 60 * 1000)),
                priority: sensor.status === 'error' ? 'high' : 
                         sensor.status === 'maintenance' ? 'medium' : 'low'
            }))
        });
    } catch (error) {
        console.error('Error fetching maintenance schedule:', error);
        res.status(500).json({
            success: false,
            message: 'Server error'
        });
    }
};

// Helper function to check thresholds and trigger alerts
async function checkThresholds(sensor, reading) {
    try {
        if (!sensor.thresholds || !reading) return;

        const { warning, critical } = sensor.thresholds;
        const value = parseFloat(reading.value);

        let alertLevel = null;
        let message = '';

        if (critical && (value >= critical.max || value <= critical.min)) {
            alertLevel = 'critical';
            message = `Critical threshold exceeded for sensor ${sensor.name}: ${value} ${reading.unit}`;
        } else if (warning && (value >= warning.max || value <= warning.min)) {
            alertLevel = 'warning';
            message = `Warning threshold exceeded for sensor ${sensor.name}: ${value} ${reading.unit}`;
        }

        if (alertLevel) {
            // Create alert notification
            await sendNotification({
                userId: sensor.user,
                type: 'sensor_alert',
                level: alertLevel,
                title: `Sensor Alert: ${sensor.name}`,
                message,
                data: {
                    sensorId: sensor._id,
                    sensorName: sensor.name,
                    reading: reading.value,
                    unit: reading.unit,
                    threshold: alertLevel,
                    location: sensor.location
                }
            });

            // Update sensor status if critical
            if (alertLevel === 'critical') {
                sensor.status = 'alert';
            }
        }
    } catch (error) {
        console.error('Error checking sensor thresholds:', error);
    }
}