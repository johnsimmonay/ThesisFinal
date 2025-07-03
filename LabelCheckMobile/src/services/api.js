import axios from 'axios';
import AsyncStorage from '@react-native-async-storage/async-storage';

const API_BASE_URL = 'http://192.168.1.2:3000';

// Create axios instance
const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 10000,
});

// Request interceptor to add auth token
api.interceptors.request.use(
  async (config) => {
    const token = await AsyncStorage.getItem('authToken');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

// Response interceptor to handle auth errors
api.interceptors.response.use(
  (response) => response,
  async (error) => {
    if (error.response?.status === 401) {
      // Token expired or invalid, clear storage
      await AsyncStorage.removeItem('authToken');
      await AsyncStorage.removeItem('userData');
    }
    return Promise.reject(error);
  }
);

// Authentication API calls
export const authAPI = {
  login: async (username, password) => {
    const response = await api.post('/auth/login', { username, password });
    return response.data;
  },

  anonymousLogin: async () => {
    const response = await api.post('/auth/anonymous');
    return response.data;
  },

  logout: async () => {
    const response = await api.post('/auth/logout');
    return response.data;
  },

  getProfile: async () => {
    const response = await api.get('/auth/profile');
    return response.data;
  },

  getSchools: async () => {
    const response = await api.get('/auth/schools');
    return response.data;
  },
};

// Scan API calls
export const scanAPI = {
  scanImage: async (imageUri) => {
    const formData = new FormData();
    formData.append('labelImage', {
      uri: imageUri,
      type: 'image/jpeg',
      name: 'label.jpg',
    });

    const response = await api.post('/scan', formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    });
    return response.data;
  },
  getHistory: async () => {
    const response = await api.get('/auth/history');
    return response.data;
  },
  saveResult: async (scanResult, foodName) => {
    // Save scan result to backend with foodName
    const response = await api.post('/scan', {
      ...scanResult,
      foodName,
    });
    return response.data;
  },
  updateFoodName: async (id, foodName) => {
    const response = await api.patch(`/auth/history/${id}`, { foodName });
    return response.data;
  },
};

// Storage helpers
export const storage = {
  saveAuthData: async (token, userData) => {
    await AsyncStorage.setItem('authToken', token);
    await AsyncStorage.setItem('userData', JSON.stringify(userData));
  },

  getAuthData: async () => {
    const token = await AsyncStorage.getItem('authToken');
    const userData = await AsyncStorage.getItem('userData');
    return {
      token,
      userData: userData ? JSON.parse(userData) : null,
    };
  },

  clearAuthData: async () => {
    await AsyncStorage.removeItem('authToken');
    await AsyncStorage.removeItem('userData');
  },
  getGuestHistory: async () => {
    const data = await AsyncStorage.getItem('guestScanHistory');
    return data ? JSON.parse(data) : [];
  },
  saveGuestHistory: async (history) => {
    await AsyncStorage.setItem('guestScanHistory', JSON.stringify(history));
  },
};

export default api; 