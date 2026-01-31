import React, { useState } from 'react';
import {
  Cog6ToothIcon,
  ServerIcon,
  BellIcon,
  ShieldCheckIcon,
  ChartBarIcon,
  DocumentTextIcon,
  ExclamationTriangleIcon
} from '@heroicons/react/24/outline';
import { useSocket } from '../context/SocketContext';

const Settings = () => {
  const { connected } = useSocket();
  const [activeTab, setActiveTab] = useState('system');
  const [settings, setSettings] = useState({
    // System settings
    autoProcessing: true,
    maxFileSize: 10,
    retentionPeriod: 90,
    backupEnabled: true,
    
    // ML settings
    confidenceThreshold: 0.75,
    riskThresholds: {
      low: 0.3,
      medium: 0.6,
      high: 0.8
    },
    
    // Notification settings
    emailAlerts: true,
    smsAlerts: false,
    pushNotifications: true,
    alertCooldown: 300,
    
    // Security settings
    sessionTimeout: 120,
    passwordPolicy: 'strong',
    twoFactorAuth: false
  });

  const tabs = [
    { id: 'system', name: 'System', icon: ServerIcon },
    { id: 'ml', name: 'ML/AI', icon: ChartBarIcon },
    { id: 'notifications', name: 'Notifications', icon: BellIcon },
    { id: 'security', name: 'Security', icon: ShieldCheckIcon },
    { id: 'maintenance', name: 'Maintenance', icon: Cog6ToothIcon }
  ];

  const handleSettingChange = (key, value) => {
    setSettings(prev => ({
      ...prev,
      [key]: value
    }));
  };

  const handleNestedSettingChange = (category, key, value) => {
    setSettings(prev => ({
      ...prev,
      [category]: {
        ...prev[category],
        [key]: value
      }
    }));
  };

  const saveSettings = async () => {
    // In real app, call API to save settings
    console.log('Settings saved:', settings);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">System Settings</h1>
          <p className="text-gray-600">
            Configure system behavior and preferences.
          </p>
        </div>
        <div className="flex items-center space-x-3">
          <div className="flex items-center space-x-2">
            <div className={`w-3 h-3 rounded-full ${connected ? 'bg-green-500' : 'bg-red-500'}`}></div>
            <span className={`text-sm font-medium ${connected ? 'text-green-600' : 'text-red-600'}`}>
              {connected ? 'Connected' : 'Disconnected'}
            </span>
          </div>
          <button
            onClick={saveSettings}
            className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700"
          >
            Save Changes
          </button>
        </div>
      </div>

      <div className="bg-white rounded-lg shadow overflow-hidden">
        {/* Tabs */}
        <div className="border-b border-gray-200">
          <nav className="flex space-x-8 px-6">
            {tabs.map((tab) => {
              const Icon = tab.icon;
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`py-4 px-1 border-b-2 font-medium text-sm flex items-center space-x-2 ${
                    activeTab === tab.id
                      ? 'border-blue-500 text-blue-600'
                      : 'border-transparent text-gray-500 hover:text-gray-700'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  <span>{tab.name}</span>
                </button>
              );
            })}
          </nav>
        </div>

        {/* Tab Content */}
        <div className="p-6">
          {activeTab === 'system' && (
            <div className="space-y-6">
              <h3 className="text-lg font-medium text-gray-900">System Configuration</h3>
              
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-4">
                  <div>
                    <label className="flex items-center">
                      <input
                        type="checkbox"
                        checked={settings.autoProcessing}
                        onChange={(e) => handleSettingChange('autoProcessing', e.target.checked)}
                        className="rounded"
                      />
                      <span className="ml-3 text-sm font-medium text-gray-700">
                        Enable auto-processing for uploaded images
                      </span>
                    </label>
                    <p className="text-xs text-gray-500 ml-6">
                      Automatically process images when uploaded
                    </p>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700">
                      Maximum file size (MB)
                    </label>
                    <input
                      type="number"
                      min="1"
                      max="100"
                      value={settings.maxFileSize}
                      onChange={(e) => handleSettingChange('maxFileSize', parseInt(e.target.value))}
                      className="mt-1 block w-full border border-gray-300 rounded-md px-3 py-2 focus:ring-blue-500 focus:border-blue-500"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700">
                      Data retention period (days)
                    </label>
                    <input
                      type="number"
                      min="30"
                      max="365"
                      value={settings.retentionPeriod}
                      onChange={(e) => handleSettingChange('retentionPeriod', parseInt(e.target.value))}
                      className="mt-1 block w-full border border-gray-300 rounded-md px-3 py-2 focus:ring-blue-500 focus:border-blue-500"
                    />
                  </div>
                </div>

                <div className="space-y-4">
                  <div>
                    <label className="flex items-center">
                      <input
                        type="checkbox"
                        checked={settings.backupEnabled}
                        onChange={(e) => handleSettingChange('backupEnabled', e.target.checked)}
                        className="rounded"
                      />
                      <span className="ml-3 text-sm font-medium text-gray-700">
                        Enable automatic backups
                      </span>
                    </label>
                    <p className="text-xs text-gray-500 ml-6">
                      Daily backups of data and configurations
                    </p>
                  </div>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'ml' && (
            <div className="space-y-6">
              <h3 className="text-lg font-medium text-gray-900">ML/AI Configuration</h3>
              
              <div className="space-y-6">
                <div>
                  <label className="block text-sm font-medium text-gray-700">
                    Confidence Threshold
                  </label>
                  <div className="mt-1 flex items-center space-x-3">
                    <input
                      type="range"
                      min="0.5"
                      max="1"
                      step="0.05"
                      value={settings.confidenceThreshold}
                      onChange={(e) => handleSettingChange('confidenceThreshold', parseFloat(e.target.value))}
                      className="flex-1"
                    />
                    <span className="text-sm font-medium text-gray-900 w-12">
                      {(settings.confidenceThreshold * 100).toFixed(0)}%
                    </span>
                  </div>
                  <p className="text-xs text-gray-500 mt-1">
                    Minimum confidence required for predictions
                  </p>
                </div>

                <div>
                  <h4 className="text-sm font-medium text-gray-700 mb-3">Risk Thresholds</h4>
                  <div className="space-y-3">
                    <div>
                      <label className="block text-xs font-medium text-gray-600">
                        Low Risk Threshold
                      </label>
                      <input
                        type="range"
                        min="0.1"
                        max="0.5"
                        step="0.05"
                        value={settings.riskThresholds.low}
                        onChange={(e) => handleNestedSettingChange('riskThresholds', 'low', parseFloat(e.target.value))}
                        className="w-full"
                      />
                      <span className="text-xs text-gray-500">
                        {(settings.riskThresholds.low * 100).toFixed(0)}%
                      </span>
                    </div>
                    
                    <div>
                      <label className="block text-xs font-medium text-gray-600">
                        Medium Risk Threshold
                      </label>
                      <input
                        type="range"
                        min="0.4"
                        max="0.8"
                        step="0.05"
                        value={settings.riskThresholds.medium}
                        onChange={(e) => handleNestedSettingChange('riskThresholds', 'medium', parseFloat(e.target.value))}
                        className="w-full"
                      />
                      <span className="text-xs text-gray-500">
                        {(settings.riskThresholds.medium * 100).toFixed(0)}%
                      </span>
                    </div>
                    
                    <div>
                      <label className="block text-xs font-medium text-gray-600">
                        High Risk Threshold
                      </label>
                      <input
                        type="range"
                        min="0.7"
                        max="1"
                        step="0.05"
                        value={settings.riskThresholds.high}
                        onChange={(e) => handleNestedSettingChange('riskThresholds', 'high', parseFloat(e.target.value))}
                        className="w-full"
                      />
                      <span className="text-xs text-gray-500">
                        {(settings.riskThresholds.high * 100).toFixed(0)}%
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'notifications' && (
            <div className="space-y-6">
              <h3 className="text-lg font-medium text-gray-900">Notification Settings</h3>
              
              <div className="space-y-6">
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                  <div>
                    <label className="flex items-center">
                      <input
                        type="checkbox"
                        checked={settings.emailAlerts}
                        onChange={(e) => handleSettingChange('emailAlerts', e.target.checked)}
                        className="rounded"
                      />
                      <span className="ml-3 text-sm font-medium text-gray-700">
                        Email Alerts
                      </span>
                    </label>
                  </div>
                  
                  <div>
                    <label className="flex items-center">
                      <input
                        type="checkbox"
                        checked={settings.smsAlerts}
                        onChange={(e) => handleSettingChange('smsAlerts', e.target.checked)}
                        className="rounded"
                      />
                      <span className="ml-3 text-sm font-medium text-gray-700">
                        SMS Alerts
                      </span>
                    </label>
                  </div>
                  
                  <div>
                    <label className="flex items-center">
                      <input
                        type="checkbox"
                        checked={settings.pushNotifications}
                        onChange={(e) => handleSettingChange('pushNotifications', e.target.checked)}
                        className="rounded"
                      />
                      <span className="ml-3 text-sm font-medium text-gray-700">
                        Push Notifications
                      </span>
                    </label>
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700">
                    Alert Cooldown Period (seconds)
                  </label>
                  <input
                    type="number"
                    min="60"
                    max="3600"
                    value={settings.alertCooldown}
                    onChange={(e) => handleSettingChange('alertCooldown', parseInt(e.target.value))}
                    className="mt-1 block w-full border border-gray-300 rounded-md px-3 py-2 focus:ring-blue-500 focus:border-blue-500"
                  />
                  <p className="text-xs text-gray-500 mt-1">
                    Minimum time between similar alerts
                  </p>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'security' && (
            <div className="space-y-6">
              <h3 className="text-lg font-medium text-gray-900">Security Settings</h3>
              
              <div className="space-y-6">
                <div>
                  <label className="block text-sm font-medium text-gray-700">
                    Session Timeout (minutes)
                  </label>
                  <select
                    value={settings.sessionTimeout}
                    onChange={(e) => handleSettingChange('sessionTimeout', parseInt(e.target.value))}
                    className="mt-1 block w-full border border-gray-300 rounded-md px-3 py-2 focus:ring-blue-500 focus:border-blue-500"
                  >
                    <option value={30}>30 minutes</option>
                    <option value={60}>1 hour</option>
                    <option value={120}>2 hours</option>
                    <option value={240}>4 hours</option>
                    <option value={480}>8 hours</option>
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700">
                    Password Policy
                  </label>
                  <select
                    value={settings.passwordPolicy}
                    onChange={(e) => handleSettingChange('passwordPolicy', e.target.value)}
                    className="mt-1 block w-full border border-gray-300 rounded-md px-3 py-2 focus:ring-blue-500 focus:border-blue-500"
                  >
                    <option value="basic">Basic (6+ characters)</option>
                    <option value="strong">Strong (8+ chars, mixed case, numbers)</option>
                    <option value="complex">Complex (12+ chars, symbols required)</option>
                  </select>
                </div>

                <div>
                  <label className="flex items-center">
                    <input
                      type="checkbox"
                      checked={settings.twoFactorAuth}
                      onChange={(e) => handleSettingChange('twoFactorAuth', e.target.checked)}
                      className="rounded"
                    />
                    <span className="ml-3 text-sm font-medium text-gray-700">
                      Enable Two-Factor Authentication
                    </span>
                  </label>
                  <p className="text-xs text-gray-500 ml-6">
                    Require additional verification for login
                  </p>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'maintenance' && (
            <div className="space-y-6">
              <h3 className="text-lg font-medium text-gray-900">System Maintenance</h3>
              
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-4">
                  <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4">
                    <div className="flex items-center space-x-2">
                      <ExclamationTriangleIcon className="w-5 h-5 text-yellow-600" />
                      <h4 className="text-sm font-medium text-yellow-800">Database Cleanup</h4>
                    </div>
                    <p className="text-xs text-yellow-700 mt-1">
                      Remove old processed images and logs
                    </p>
                    <button className="mt-2 px-3 py-1 bg-yellow-600 text-white text-sm rounded hover:bg-yellow-700">
                      Run Cleanup
                    </button>
                  </div>

                  <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                    <div className="flex items-center space-x-2">
                      <DocumentTextIcon className="w-5 h-5 text-blue-600" />
                      <h4 className="text-sm font-medium text-blue-800">Export Logs</h4>
                    </div>
                    <p className="text-xs text-blue-700 mt-1">
                      Download system and error logs
                    </p>
                    <button className="mt-2 px-3 py-1 bg-blue-600 text-white text-sm rounded hover:bg-blue-700">
                      Export Logs
                    </button>
                  </div>
                </div>

                <div className="space-y-4">
                  <div className="bg-green-50 border border-green-200 rounded-lg p-4">
                    <div className="flex items-center space-x-2">
                      <ServerIcon className="w-5 h-5 text-green-600" />
                      <h4 className="text-sm font-medium text-green-800">System Health Check</h4>
                    </div>
                    <p className="text-xs text-green-700 mt-1">
                      Verify all services are running correctly
                    </p>
                    <button className="mt-2 px-3 py-1 bg-green-600 text-white text-sm rounded hover:bg-green-700">
                      Run Health Check
                    </button>
                  </div>

                  <div className="bg-red-50 border border-red-200 rounded-lg p-4">
                    <div className="flex items-center space-x-2">
                      <ExclamationTriangleIcon className="w-5 h-5 text-red-600" />
                      <h4 className="text-sm font-medium text-red-800">Reset System</h4>
                    </div>
                    <p className="text-xs text-red-700 mt-1">
                      Reset all settings to defaults (danger!)
                    </p>
                    <button className="mt-2 px-3 py-1 bg-red-600 text-white text-sm rounded hover:bg-red-700">
                      Reset System
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default Settings;