import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import {
  ChartBarIcon,
  ExclamationTriangleIcon,
  CloudArrowUpIcon,
  CheckCircleIcon,
  XCircleIcon,
  ClockIcon,
  SignalIcon
} from '@heroicons/react/24/outline';
import { Line, Doughnut } from 'react-chartjs-2';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Title,
  Tooltip,
  Legend,
  ArcElement,
} from 'chart.js';
import { useDashboard } from '../hooks/useSocket';
import { useSocket } from '../context/SocketContext';
import { useApi } from '../hooks/useApi';
import { api } from '../services/api';

ChartJS.register(
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Title,
  Tooltip,
  Legend,
  ArcElement
);

const Dashboard = () => {
  const [dashboardData, setDashboardData] = useState({
    alerts: [],
    predictions: [],
    stats: {
      totalPredictions: 0,
      rockfallsDetected: 0,
      averageConfidence: 0,
      activeAlerts: 0
    }
  });
  const [loading, setLoading] = useState(true);

  const { subscribeToDashboard, unsubscribeFromDashboard, subscribe } = useDashboard();
  const { connected, connectionStatus } = useSocket();

  // Fetch initial dashboard data
  useEffect(() => {
    const fetchDashboardData = async () => {
      try {
        setLoading(true);
        
        // Fetch dashboard stats
        const statsResponse = await api.apiCall('get', '/dashboard/stats');
        if (statsResponse && statsResponse.success) {
          setDashboardData(prev => ({
            ...prev,
            stats: statsResponse.data.overview || prev.stats,
            predictions: statsResponse.data.recentPredictions || [],
          }));
        }

        // Fetch recent alerts
        const alertsResponse = await api.apiCall('get', '/alerts', null, { 
          params: { limit: 10, status: 'active' } 
        });
        if (alertsResponse && alertsResponse.success) {
          setDashboardData(prev => ({
            ...prev,
            alerts: alertsResponse.data.alerts || []
          }));
        }

        // Fetch recent predictions
        const predictionsResponse = await api.apiCall('get', '/predictions', null, { 
          params: { limit: 10, sort: '-createdAt' } 
        });
        if (predictionsResponse && predictionsResponse.success) {
          setDashboardData(prev => ({
            ...prev,
            predictions: predictionsResponse.data.predictions || []
          }));
        }

      } catch (error) {
        console.error('Error fetching dashboard data:', error);
        // Set some sample data for demo
        setDashboardData({
          alerts: [
            {
              _id: '1',
              title: 'High Risk Detection',
              location: { name: 'Sector A-1' },
              severity: 'high',
              status: 'active'
            },
            {
              _id: '2',
              title: 'Sensor Offline',
              location: { name: 'Sector B-3' },
              severity: 'medium',
              status: 'acknowledged'
            }
          ],
          predictions: [
            {
              _id: '1',
              result: 'Rockfall Detected',
              confidence: 0.85,
              createdAt: new Date().toISOString(),
              prediction: 'positive'
            },
            {
              _id: '2',
              result: 'No Rockfall',
              confidence: 0.92,
              createdAt: new Date(Date.now() - 3600000).toISOString(),
              prediction: 'negative'
            }
          ],
          stats: {
            totalPredictions: 45,
            rockfallsDetected: 8,
            averageConfidence: 0.87,
            activeAlerts: 3
          }
        });
      } finally {
        setLoading(false);
      }
    };

    fetchDashboardData();
  }, []);

  // Subscribe to dashboard updates
  useEffect(() => {
    if (connected && !loading) {
      subscribeToDashboard();
      
      // Subscribe to real-time events
      const unsubscribeDashboard = subscribe('dashboard_data', (data) => {
        console.log('Dashboard data received:', data);
        setDashboardData(prev => ({
          ...prev,
          alerts: data.alerts || prev.alerts,
          predictions: data.predictions || prev.predictions
        }));
      });

      const unsubscribeAlert = subscribe('dashboard_alert', (alert) => {
        console.log('Dashboard alert received:', alert);
        setDashboardData(prev => ({
          ...prev,
          alerts: [alert, ...prev.alerts.slice(0, 9)]
        }));
      });

      const unsubscribePrediction = subscribe('new_prediction', (prediction) => {
        console.log('New prediction received:', prediction);
        setDashboardData(prev => ({
          ...prev,
          predictions: [prediction, ...prev.predictions.slice(0, 4)]
        }));
      });

      const unsubscribeSensorAnomaly = subscribe('sensor_anomaly', (data) => {
        console.log('Sensor anomaly received:', data);
      });

      return () => {
        unsubscribeDashboard();
        unsubscribeAlert();
        unsubscribePrediction();
        unsubscribeSensorAnomaly();
        unsubscribeFromDashboard();
      };
    }
  }, [connected, loading, subscribeToDashboard, unsubscribeFromDashboard, subscribe]);

  // Calculate stats from current data (fallback)
  useEffect(() => {
    if (dashboardData.predictions.length > 0 && dashboardData.stats.totalPredictions === 0) {
      const stats = {
        totalPredictions: dashboardData.predictions.length,
        rockfallsDetected: dashboardData.predictions.filter(
          p => p.result?.includes('rockfall') || p.result?.includes('Rockfall') || p.prediction === 'positive'
        ).length,
        averageConfidence: dashboardData.predictions.length > 0
          ? dashboardData.predictions.reduce((acc, p) => acc + (p.confidence || 0), 0) / dashboardData.predictions.length
          : 0,
        activeAlerts: dashboardData.alerts.filter(
          a => a.status === 'active' || a.status === 'acknowledged'
        ).length
      };

      setDashboardData(prev => ({ ...prev, stats }));
    }
  }, [dashboardData.predictions, dashboardData.alerts, dashboardData.stats.totalPredictions]);

  const connectionStatusColor = {
    connected: 'text-green-500',
    reconnecting: 'text-yellow-500',
    disconnected: 'text-red-500'
  };

  const connectionStatusIcon = {
    connected: CheckCircleIcon,
    reconnecting: ClockIcon,
    disconnected: XCircleIcon
  };

  const StatusIcon = connectionStatusIcon[connectionStatus] || XCircleIcon;

  // Sample chart data
  const predictionTrendData = {
    labels: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
    datasets: [
      {
        label: 'Predictions',
        data: [12, 19, 8, 15, 22, 7, 14],
        borderColor: 'rgb(59, 130, 246)',
        backgroundColor: 'rgba(59, 130, 246, 0.1)',
        tension: 0.4,
      },
      {
        label: 'Rockfall Detected',
        data: [2, 3, 1, 4, 5, 1, 2],
        borderColor: 'rgb(239, 68, 68)',
        backgroundColor: 'rgba(239, 68, 68, 0.1)',
        tension: 0.4,
      }
    ],
  };

  const riskLevelData = {
    labels: ['Low', 'Medium', 'High', 'Critical'],
    datasets: [
      {
        data: [45, 25, 20, 10],
        backgroundColor: [
          'rgba(34, 197, 94, 0.8)',
          'rgba(251, 191, 36, 0.8)',
          'rgba(249, 115, 22, 0.8)',
          'rgba(239, 68, 68, 0.8)',
        ],
        borderWidth: 0,
      },
    ],
  };

  const StatCard = ({ title, value, icon: Icon, color, subtitle }) => (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="bg-white rounded-xl shadow-lg p-6 border border-gray-100"
    >
      <div className="flex items-center justify-between">
        <div>
          <p className="text-gray-600 text-sm font-medium">{title}</p>
          <p className={`text-3xl font-bold ${color}`}>{value}</p>
          {subtitle && <p className="text-gray-500 text-xs mt-1">{subtitle}</p>}
        </div>
        <div className={`p-3 rounded-full ${color.replace('text-', 'bg-').replace('500', '100')}`}>
          <Icon className={`h-8 w-8 ${color}`} />
        </div>
      </div>
    </motion.div>
  );

  const AlertItem = ({ alert }) => {
    const severityColors = {
      low: 'text-green-600 bg-green-50',
      medium: 'text-yellow-600 bg-yellow-50',
      high: 'text-orange-600 bg-orange-50',
      critical: 'text-red-600 bg-red-50'
    };

    return (
      <motion.div
        initial={{ opacity: 0, x: -20 }}
        animate={{ opacity: 1, x: 0 }}
        className="flex items-center justify-between p-4 bg-gray-50 rounded-lg"
      >
        <div className="flex items-center space-x-3">
          <ExclamationTriangleIcon className="h-5 w-5 text-orange-500" />
          <div>
            <p className="font-medium text-gray-900">{alert.title || 'Alert'}</p>
            <p className="text-sm text-gray-600">{alert.location?.name || 'Unknown location'}</p>
          </div>
        </div>
        <span className={`px-2 py-1 rounded-full text-xs font-medium ${severityColors[alert.severity] || severityColors.medium}`}>
          {alert.severity || 'medium'}
        </span>
      </motion.div>
    );
  };

  const PredictionItem = ({ prediction }) => (
    <motion.div
      initial={{ opacity: 0, x: -20 }}
      animate={{ opacity: 1, x: 0 }}
      className="flex items-center justify-between p-4 bg-gray-50 rounded-lg"
    >
      <div className="flex items-center space-x-3">
        <CloudArrowUpIcon className="h-5 w-5 text-blue-500" />
        <div>
          <p className="font-medium text-gray-900">
            {prediction.result || prediction.prediction || 'Analysis Complete'}
          </p>
          <p className="text-sm text-gray-600">
            Confidence: {((prediction.confidence || 0) * 100).toFixed(1)}%
          </p>
        </div>
      </div>
      <span className="text-xs text-gray-500">
        {new Date(prediction.createdAt).toLocaleDateString()}
      </span>
    </motion.div>
  );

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
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-3xl font-bold text-gray-900">Dashboard</h1>
              <p className="text-gray-600 mt-1">Real-time rockfall monitoring overview</p>
            </div>
            <div className="flex items-center space-x-2">
              <StatusIcon className={`h-5 w-5 ${connectionStatusColor[connectionStatus]}`} />
              <span className={`text-sm font-medium ${connectionStatusColor[connectionStatus]}`}>
                {connectionStatus.charAt(0).toUpperCase() + connectionStatus.slice(1)}
              </span>
            </div>
          </div>
        </div>

        {/* Stats Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
          <StatCard
            title="Total Predictions"
            value={dashboardData.stats.totalPredictions}
            icon={ChartBarIcon}
            color="text-blue-500"
            subtitle="This week"
          />
          <StatCard
            title="Rockfalls Detected"
            value={dashboardData.stats.rockfallsDetected}
            icon={ExclamationTriangleIcon}
            color="text-red-500"
            subtitle="Requiring attention"
          />
          <StatCard
            title="Average Confidence"
            value={`${(dashboardData.stats.averageConfidence * 100).toFixed(1)}%`}
            icon={CheckCircleIcon}
            color="text-green-500"
            subtitle="Model accuracy"
          />
          <StatCard
            title="Active Alerts"
            value={dashboardData.stats.activeAlerts}
            icon={SignalIcon}
            color="text-orange-500"
            subtitle="Need response"
          />
        </div>

        {/* Charts Row */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8">
          {/* Prediction Trend Chart */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="bg-white rounded-xl shadow-lg p-6"
          >
            <h3 className="text-lg font-semibold text-gray-900 mb-4">Prediction Trends</h3>
            <Line
              data={predictionTrendData}
              options={{
                responsive: true,
                plugins: {
                  legend: {
                    position: 'top',
                  },
                },
                scales: {
                  y: {
                    beginAtZero: true,
                  },
                },
              }}
            />
          </motion.div>

          {/* Risk Level Distribution */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="bg-white rounded-xl shadow-lg p-6"
          >
            <h3 className="text-lg font-semibold text-gray-900 mb-4">Risk Level Distribution</h3>
            <Doughnut
              data={riskLevelData}
              options={{
                responsive: true,
                plugins: {
                  legend: {
                    position: 'bottom',
                  },
                },
              }}
            />
          </motion.div>
        </div>

        {/* Recent Activity */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Recent Alerts */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="bg-white rounded-xl shadow-lg p-6"
          >
            <h3 className="text-lg font-semibold text-gray-900 mb-4">Recent Alerts</h3>
            <div className="space-y-3">
              {dashboardData.alerts.length > 0 ? (
                dashboardData.alerts.slice(0, 5).map((alert, index) => (
                  <AlertItem key={alert._id || index} alert={alert} />
                ))
              ) : (
                <p className="text-gray-500 text-center py-8">No recent alerts</p>
              )}
            </div>
          </motion.div>

          {/* Recent Predictions */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="bg-white rounded-xl shadow-lg p-6"
          >
            <h3 className="text-lg font-semibold text-gray-900 mb-4">Recent Predictions</h3>
            <div className="space-y-3">
              {dashboardData.predictions.length > 0 ? (
                dashboardData.predictions.slice(0, 5).map((prediction, index) => (
                  <PredictionItem key={prediction._id || index} prediction={prediction} />
                ))
              ) : (
                <p className="text-gray-500 text-center py-8">No recent predictions</p>
              )}
            </div>
          </motion.div>
        </div>
      </div>
    </div>
  );
};

export default Dashboard;