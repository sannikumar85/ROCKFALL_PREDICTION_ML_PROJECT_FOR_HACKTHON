import React, { useState, useCallback } from 'react';
import { useDropzone } from 'react-dropzone';
import {
  CloudArrowUpIcon,
  PhotoIcon,
  XMarkIcon,
  CheckCircleIcon,
  ExclamationTriangleIcon
} from '@heroicons/react/24/outline';
import { api } from '../services/api';
import { useNotification } from '../context/NotificationContext';
import LoadingSpinner from '../components/Common/LoadingSpinner';
import { formatFileSize } from '../utils/helpers';

const Upload = () => {
  const [files, setFiles] = useState([]);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState({});
  const { notifyProcessingStatus } = useNotification();

  const onDrop = useCallback((acceptedFiles, rejectedFiles) => {
    // Handle rejected files
    rejectedFiles.forEach(({ file, errors }) => {
      console.error(`File ${file.name} rejected:`, errors);
    });

    // Process accepted files
    const newFiles = acceptedFiles.map(file => ({
      id: Math.random().toString(36).substr(2, 9),
      file,
      status: 'ready', // ready, uploading, processing, completed, error
      preview: URL.createObjectURL(file),
      result: null,
      error: null
    }));

    setFiles(prev => [...prev, ...newFiles]);
  }, []);

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: {
      'image/*': ['.jpeg', '.jpg', '.png', '.webp']
    },
    maxSize: 10 * 1024 * 1024, // 10MB
    multiple: true
  });

  const removeFile = (fileId) => {
    setFiles(prev => prev.filter(f => f.id !== fileId));
  };

  const uploadFile = async (fileItem) => {
    try {
      setFiles(prev => prev.map(f => 
        f.id === fileItem.id ? { ...f, status: 'uploading' } : f
      ));

      const result = await api.uploadImage(fileItem.file, {
        onProgress: (progressEvent) => {
          const percentCompleted = Math.round(
            (progressEvent.loaded * 100) / progressEvent.total
          );
          setUploadProgress(prev => ({
            ...prev,
            [fileItem.id]: percentCompleted
          }));
        }
      });

      setFiles(prev => prev.map(f => 
        f.id === fileItem.id 
          ? { ...f, status: 'processing', result }
          : f
      ));

      // Notify processing started
      notifyProcessingStatus('started', result.id);

      // Poll for result (in real app, this would be handled by WebSocket)
      setTimeout(() => {
        setFiles(prev => prev.map(f => 
          f.id === fileItem.id 
            ? { 
                ...f, 
                status: 'completed',
                result: {
                  ...result,
                  prediction: {
                    risk_level: Math.random() > 0.7 ? 'high' : Math.random() > 0.4 ? 'medium' : 'low',
                    confidence: Math.random() * 0.3 + 0.7,
                    processing_time: Math.random() * 3 + 1
                  }
                }
              }
            : f
        ));
        notifyProcessingStatus('completed', result.id);
      }, 3000 + Math.random() * 2000);

    } catch (error) {
      console.error('Upload failed:', error);
      setFiles(prev => prev.map(f => 
        f.id === fileItem.id 
          ? { 
              ...f, 
              status: 'error', 
              error: error.response?.data?.message || 'Upload failed' 
            }
          : f
      ));
    }
  };

  const uploadAll = async () => {
    setUploading(true);
    const readyFiles = files.filter(f => f.status === 'ready');
    
    try {
      await Promise.all(readyFiles.map(uploadFile));
    } catch (error) {
      console.error('Bulk upload error:', error);
    } finally {
      setUploading(false);
    }
  };

  const clearCompleted = () => {
    setFiles(prev => prev.filter(f => f.status !== 'completed'));
  };

  const getStatusColor = (status) => {
    switch (status) {
      case 'ready': return 'text-gray-500';
      case 'uploading': return 'text-blue-500';
      case 'processing': return 'text-yellow-500';
      case 'completed': return 'text-green-500';
      case 'error': return 'text-red-500';
      default: return 'text-gray-500';
    }
  };

  const getStatusIcon = (status) => {
    switch (status) {
      case 'uploading':
      case 'processing':
        return <LoadingSpinner size="sm" />;
      case 'completed':
        return <CheckCircleIcon className="w-5 h-5 text-green-500" />;
      case 'error':
        return <ExclamationTriangleIcon className="w-5 h-5 text-red-500" />;
      default:
        return <PhotoIcon className="w-5 h-5 text-gray-400" />;
    }
  };

  const getRiskBadge = (riskLevel) => {
    const colors = {
      low: 'bg-green-100 text-green-800',
      medium: 'bg-yellow-100 text-yellow-800',
      high: 'bg-red-100 text-red-800'
    };
    return colors[riskLevel] || colors.low;
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Image Upload & Analysis</h1>
        <p className="text-gray-600">
          Upload images to detect potential rockfall risks using AI analysis.
        </p>
      </div>

      {/* Upload Area */}
      <div
        {...getRootProps()}
        className={`relative border-2 border-dashed rounded-lg p-8 text-center transition-colors ${
          isDragActive 
            ? 'border-blue-400 bg-blue-50' 
            : 'border-gray-300 hover:border-gray-400'
        }`}
      >
        <input {...getInputProps()} />
        <div className="space-y-4">
          <div className="flex justify-center">
            <CloudArrowUpIcon className={`w-12 h-12 ${
              isDragActive ? 'text-blue-500' : 'text-gray-400'
            }`} />
          </div>
          <div>
            <h3 className="text-lg font-medium text-gray-900">
              {isDragActive ? 'Drop images here' : 'Upload images for analysis'}
            </h3>
            <p className="text-gray-500 mt-2">
              Drag and drop images here, or <span className="text-blue-600">browse</span> to select files
            </p>
            <p className="text-sm text-gray-400 mt-1">
              Supports JPEG, PNG, WebP up to 10MB each
            </p>
          </div>
        </div>
      </div>

      {/* File List */}
      {files.length > 0 && (
        <div className="bg-white rounded-lg shadow">
          <div className="px-6 py-4 border-b border-gray-200">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-medium text-gray-900">
                Files ({files.length})
              </h3>
              <div className="flex space-x-2">
                <button
                  onClick={clearCompleted}
                  className="px-3 py-1 text-sm text-gray-600 hover:text-gray-800"
                  disabled={!files.some(f => f.status === 'completed')}
                >
                  Clear Completed
                </button>
                <button
                  onClick={uploadAll}
                  disabled={uploading || !files.some(f => f.status === 'ready')}
                  className="px-4 py-2 bg-blue-600 text-white text-sm font-medium rounded-md hover:bg-blue-700 disabled:bg-gray-400 disabled:cursor-not-allowed flex items-center space-x-2"
                >
                  {uploading ? (
                    <>
                      <LoadingSpinner size="sm" />
                      <span>Processing...</span>
                    </>
                  ) : (
                    <span>Upload All</span>
                  )}
                </button>
              </div>
            </div>
          </div>

          <div className="divide-y divide-gray-200">
            {files.map((fileItem) => (
              <div key={fileItem.id} className="px-6 py-4">
                <div className="flex items-center space-x-4">
                  {/* Image Preview */}
                  <div className="flex-shrink-0">
                    <img
                      src={fileItem.preview}
                      alt="Preview"
                      className="w-16 h-16 object-cover rounded-lg"
                    />
                  </div>

                  {/* File Info */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between">
                      <p className="text-sm font-medium text-gray-900 truncate">
                        {fileItem.file.name}
                      </p>
                      <button
                        onClick={() => removeFile(fileItem.id)}
                        className="text-gray-400 hover:text-gray-600"
                      >
                        <XMarkIcon className="w-4 h-4" />
                      </button>
                    </div>
                    <p className="text-sm text-gray-500">
                      {formatFileSize(fileItem.file.size)}
                    </p>

                    {/* Status */}
                    <div className="flex items-center space-x-2 mt-2">
                      {getStatusIcon(fileItem.status)}
                      <span className={`text-sm font-medium capitalize ${getStatusColor(fileItem.status)}`}>
                        {fileItem.status === 'ready' ? 'Ready to upload' :
                         fileItem.status === 'uploading' ? `Uploading ${uploadProgress[fileItem.id] || 0}%` :
                         fileItem.status}
                      </span>
                    </div>

                    {/* Results */}
                    {fileItem.status === 'completed' && fileItem.result?.prediction && (
                      <div className="mt-3 p-3 bg-gray-50 rounded-lg">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center space-x-3">
                            <span className={`px-2 py-1 text-xs font-medium rounded-full ${getRiskBadge(fileItem.result.prediction.risk_level)}`}>
                              {fileItem.result.prediction.risk_level.toUpperCase()} RISK
                            </span>
                            <span className="text-sm text-gray-600">
                              {(fileItem.result.prediction.confidence * 100).toFixed(1)}% confidence
                            </span>
                          </div>
                          <span className="text-sm text-gray-500">
                            {fileItem.result.prediction.processing_time.toFixed(1)}s
                          </span>
                        </div>
                      </div>
                    )}

                    {/* Error */}
                    {fileItem.status === 'error' && (
                      <div className="mt-2 p-2 bg-red-50 rounded text-sm text-red-600">
                        {fileItem.error}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Info Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-white rounded-lg shadow p-6">
          <h3 className="text-lg font-semibold text-gray-900 mb-2">Supported Formats</h3>
          <ul className="text-sm text-gray-600 space-y-1">
            <li>• JPEG (.jpg, .jpeg)</li>
            <li>• PNG (.png)</li>
            <li>• WebP (.webp)</li>
          </ul>
        </div>

        <div className="bg-white rounded-lg shadow p-6">
          <h3 className="text-lg font-semibold text-gray-900 mb-2">File Requirements</h3>
          <ul className="text-sm text-gray-600 space-y-1">
            <li>• Maximum size: 10MB</li>
            <li>• Minimum resolution: 256x256</li>
            <li>• Multiple files supported</li>
          </ul>
        </div>

        <div className="bg-white rounded-lg shadow p-6">
          <h3 className="text-lg font-semibold text-gray-900 mb-2">AI Analysis</h3>
          <ul className="text-sm text-gray-600 space-y-1">
            <li>• Rock stability assessment</li>
            <li>• Risk level classification</li>
            <li>• Confidence scoring</li>
          </ul>
        </div>
      </div>
    </div>
  );
};

export default Upload;