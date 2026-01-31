import { useState, useEffect, useCallback } from 'react';
import { api } from '../services/api';

export const useApi = (endpoint, options = {}) => {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const {
    method = 'GET',
    params = {},
    immediate = true,
    dependencies = []
  } = options;

  const execute = useCallback(async (customParams = {}) => {
    try {
      setLoading(true);
      setError(null);
      
      const finalParams = { ...params, ...customParams };
      let response;

      switch (method.toLowerCase()) {
        case 'get':
          response = await api.apiCall('get', endpoint, null, { params: finalParams });
          break;
        case 'post':
          response = await api.apiCall('post', endpoint, finalParams);
          break;
        case 'put':
          response = await api.apiCall('put', endpoint, finalParams);
          break;
        case 'delete':
          response = await api.apiCall('delete', endpoint);
          break;
        default:
          response = await api.apiCall('get', endpoint, null, { params: finalParams });
      }

      setData(response);
      return response;
    } catch (err) {
      setError(err);
      throw err;
    } finally {
      setLoading(false);
    }
  }, [endpoint, method, JSON.stringify(params)]);

  useEffect(() => {
    if (immediate && endpoint) {
      execute();
    }
  }, [execute, immediate, ...dependencies]);

  const refetch = useCallback(() => execute(), [execute]);

  return {
    data,
    loading,
    error,
    execute,
    refetch
  };
};