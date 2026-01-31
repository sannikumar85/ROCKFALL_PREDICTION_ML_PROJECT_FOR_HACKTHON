import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import {
  ExclamationTriangleIcon,
  CheckCircleIcon,
  ClockIcon,
  XMarkIcon,
  EyeIcon,
  MapPinIcon,
  CalendarIcon
} from '@heroicons/react/24/outline';
import { useAlerts, useDashboard } from '../hooks/useSocket';
import { useSocket } from '../context/SocketContext';
import { useAuth } from '../hooks/useAuth';

const AlertsPage = () => {
  const [alerts, setAlerts] = useState([]);
  const [filteredAlerts, setFilteredAlerts] = useState([]);
  const [selectedSeverity, setSelectedSeverity] = useState('all');
  const [selectedStatus, setSelectedStatus] = useState('all');
  const [selectedAlert, setSelectedAlert] = useState(null);
  const [loading, setLoading] = useState(true);

  const { acknowledgeAlert, resolveAlert, joinLocation } = useAlerts();
  const { subscribe } = useDashboard();
  const { connected } = useSocket();
  const { user } = useAuth();

  // Subscribe to real-time alert updates
  useEffect(() => {
    if (connected) {
      const unsubscribeNewAlert = subscribe('new_alert', (alert) => {
        console.log('New alert received:', alert);
        setAlerts(prev => [alert, ...prev]);
      });

      const unsubscribeAlertAck = subscribe('alert_acknowledged', (data) => {
        console.log('Alert acknowledged:', data);
        setAlerts(prev => prev.map(alert => 
          alert._id === data.alertId 
            ? { ...alert, status: 'acknowledged', acknowledgedBy: data.acknowledgedBy, acknowledgedAt: data.acknowledgedAt }
            : alert
        ));
      });

      const unsubscribeAlertResolved = subscribe('alert_resolved', (data) => {
        console.log('Alert resolved:', data);
        setAlerts(prev => prev.map(alert => 
          alert._id === data.alertId 
            ? { ...alert, status: 'resolved', resolvedBy: data.resolvedBy, resolvedAt: data.resolvedAt }
            : alert
        ));
      });

      const unsubscribeDashboard = subscribe('dashboard_data', (data) => {
        if (data.alerts) {
          setAlerts(data.alerts);
          setLoading(false);
        }
      });

      return () => {
        unsubscribeNewAlert();
        unsubscribeAlertAck();
        unsubscribeAlertResolved();
        unsubscribeDashboard();
      };
    }
  }, [connected, subscribe]);

  // Filter alerts based on selected criteria
  useEffect(() => {
    let filtered = alerts;

    if (selectedSeverity !== 'all') {
      filtered = filtered.filter(alert => alert.severity === selectedSeverity);
    }

    if (selectedStatus !== 'all') {
      filtered = filtered.filter(alert => alert.status === selectedStatus);
    }

    setFilteredAlerts(filtered);
  }, [alerts, selectedSeverity, selectedStatus]);

  const handleAcknowledge = (alertId) => {
    const notes = prompt('Add acknowledgment notes (optional):');
    acknowledgeAlert(alertId, notes || '');
  };

  const handleResolve = (alertId) => {
    const resolution = prompt('Provide resolution details:');
    if (resolution) {
      const notes = prompt('Additional notes (optional):');
      resolveAlert(alertId, resolution, notes || '');
    }
  };

  const handleJoinLocation = (locationId) => {
    joinLocation(locationId);
  };

  const severityColors = {
    low: {
      bg: 'bg-green-50',
      text: 'text-green-800',
      border: 'border-green-200',
      icon: 'text-green-500'
    },
    medium: {
      bg: 'bg-yellow-50',
      text: 'text-yellow-800',
      border: 'border-yellow-200',
      icon: 'text-yellow-500'
    },
    high: {
      bg: 'bg-orange-50',
      text: 'text-orange-800',
      border: 'border-orange-200',
      icon: 'text-orange-500'
    },
    critical: {
      bg: 'bg-red-50',
      text: 'text-red-800',
      border: 'border-red-200',
      icon: 'text-red-500'
    }
  };

  const statusColors = {
    active: 'bg-red-100 text-red-800',
    acknowledged: 'bg-yellow-100 text-yellow-800',
    resolved: 'bg-green-100 text-green-800'
  };

  const AlertCard = ({ alert }) => {
    const colors = severityColors[alert.severity] || severityColors.medium;
    
    return (
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className={`${colors.bg} ${colors.border} border rounded-lg p-6 shadow-sm`}
      >
        <div className="flex items-start justify-between">
          <div className="flex-1">
            <div className="flex items-center space-x-3 mb-3">
              <ExclamationTriangleIcon className={`h-6 w-6 ${colors.icon}`} />
              <div>
                <h3 className={`font-semibold ${colors.text}`}>{alert.title || 'Alert'}</h3>
                <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${statusColors[alert.status] || statusColors.active}`}>
                  {alert.status || 'active'}
                </span>
              </div>
            </div>
            
            <p className="text-gray-700 mb-4">{alert.description || 'No description provided'}</p>
            
            <div className="flex items-center space-x-4 text-sm text-gray-600 mb-4">
              {alert.location && (
                <div className="flex items-center space-x-1">
                  <MapPinIcon className="h-4 w-4" />
                  <span>{alert.location.name || 'Unknown location'}</span>
                </div>
              )}
              <div className="flex items-center space-x-1">
                <CalendarIcon className="h-4 w-4" />
                <span>{new Date(alert.createdAt).toLocaleString()}</span>
              </div>
              {alert.confidence && (
                <span>Confidence: {(alert.confidence * 100).toFixed(1)}%</span>
              )}
            </div>

            {alert.acknowledgedBy && (
              <div className="text-sm text-gray-600 mb-2">
                Acknowledged by {alert.acknowledgedBy.name} at {new Date(alert.acknowledgedAt).toLocaleString()}
              </div>
            )}

            {alert.resolvedBy && (
              <div className="text-sm text-gray-600 mb-2">
                Resolved by {alert.resolvedBy.name} at {new Date(alert.resolvedAt).toLocaleString()}
              </div>
            )}
          </div>
          
          <div className="flex flex-col space-y-2">
            <button
              onClick={() => setSelectedAlert(alert)}
              className="p-2 text-gray-500 hover:text-gray-700 rounded-full hover:bg-gray-100"
              title="View details"
            >
              <EyeIcon className="h-5 w-5" />
            </button>
            
            {alert.location && (
              <button
                onClick={() => handleJoinLocation(alert.location._id || alert.location.id)}
                className="p-2 text-blue-500 hover:text-blue-700 rounded-full hover:bg-blue-100"
                title="Join location updates"
              >
                <MapPinIcon className="h-5 w-5" />
              </button>
            )}
          </div>
        </div>
        
        {/* Action buttons */}
        <div className="flex space-x-2 mt-4">
          {alert.status === 'active' && (
            <button
              onClick={() => handleAcknowledge(alert._id)}
              className="px-4 py-2 bg-yellow-600 text-white rounded-md text-sm font-medium hover:bg-yellow-700 transition-colors"
            >
              Acknowledge
            </button>
          )}
          
          {(alert.status === 'active' || alert.status === 'acknowledged') && 
           (user?.role === 'admin' || user?.role === 'operator') && (
            <button
              onClick={() => handleResolve(alert._id)}
              className="px-4 py-2 bg-green-600 text-white rounded-md text-sm font-medium hover:bg-green-700 transition-colors"
            >
              Resolve
            </button>
          )}
        </div>
      </motion.div>
    );
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="animate-spin rounded-full h-32 w-32 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 p-6">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-gray-900">Real-time Alerts</h1>
          <p className="text-gray-600 mt-1">Monitor and manage system alerts in real-time</p>
        </div>

        {/* Filters */}
        <div className="bg-white rounded-lg shadow-sm p-4 mb-6">
          <div className="flex flex-wrap gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Severity</label>
              <select
                value={selectedSeverity}
                onChange={(e) => setSelectedSeverity(e.target.value)}
                className="block w-32 px-3 py-2 border border-gray-300 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
              >
                <option value="all">All</option>
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
                <option value="critical">Critical</option>
              </select>
            </div>
            
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Status</label>
              <select
                value={selectedStatus}
                onChange={(e) => setSelectedStatus(e.target.value)}
                className="block w-32 px-3 py-2 border border-gray-300 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
              >
                <option value="all">All</option>
                <option value="active">Active</option>
                <option value="acknowledged">Acknowledged</option>
                <option value="resolved">Resolved</option>
              </select>
            </div>

            <div className="flex items-end">
              <div className="flex items-center space-x-2 text-sm text-gray-600">
                <span className={`inline-block w-2 h-2 rounded-full ${connected ? 'bg-green-500' : 'bg-red-500'}`}></span>
                <span>{connected ? 'Real-time updates active' : 'Connection lost'}</span>
              </div>
            </div>
          </div>
        </div>

        {/* Alert Stats */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-8">
          <div className="bg-white rounded-lg shadow-sm p-4">
            <div className="flex items-center">
              <div className="w-8 h-8 bg-red-100 rounded-full flex items-center justify-center">
                <ExclamationTriangleIcon className="h-5 w-5 text-red-600" />
              </div>
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-600">Active Alerts</p>
                <p className="text-2xl font-bold text-gray-900">
                  {alerts.filter(a => a.status === 'active').length}
                </p>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-lg shadow-sm p-4">
            <div className="flex items-center">
              <div className="w-8 h-8 bg-yellow-100 rounded-full flex items-center justify-center">
                <ClockIcon className="h-5 w-5 text-yellow-600" />
              </div>
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-600">Acknowledged</p>
                <p className="text-2xl font-bold text-gray-900">
                  {alerts.filter(a => a.status === 'acknowledged').length}
                </p>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-lg shadow-sm p-4">
            <div className="flex items-center">
              <div className="w-8 h-8 bg-green-100 rounded-full flex items-center justify-center">
                <CheckCircleIcon className="h-5 w-5 text-green-600" />
              </div>
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-600">Resolved</p>
                <p className="text-2xl font-bold text-gray-900">
                  {alerts.filter(a => a.status === 'resolved').length}
                </p>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-lg shadow-sm p-4">
            <div className="flex items-center">
              <div className="w-8 h-8 bg-blue-100 rounded-full flex items-center justify-center">
                <ExclamationTriangleIcon className="h-5 w-5 text-blue-600" />
              </div>
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-600">Total</p>
                <p className="text-2xl font-bold text-gray-900">{alerts.length}</p>
              </div>
            </div>
          </div>
        </div>

        {/* Alerts List */}
        <div className="space-y-4">
          {filteredAlerts.length === 0 ? (
            <div className="bg-white rounded-lg shadow-sm p-8 text-center">
              <ExclamationTriangleIcon className="h-12 w-12 text-gray-300 mx-auto mb-4" />
              <p className="text-gray-500">No alerts match the current filters</p>
            </div>
          ) : (
            filteredAlerts.map((alert, index) => (
              <AlertCard key={alert._id || index} alert={alert} />
            ))
          )}
        </div>
      </div>
    </div>
  );
};

export default AlertsPage;