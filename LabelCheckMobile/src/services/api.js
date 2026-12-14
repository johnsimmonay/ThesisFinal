import axios from 'axios';
import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

// The web build injects API_URL at build time (see web/webpack.config.js).
// Native builds use the hosted demo server.
let BUILD_API_URL;
try {
  BUILD_API_URL = process.env.API_URL; // replaced with a literal by webpack's DefinePlugin
} catch {
  BUILD_API_URL = undefined;
}
export const API_BASE_URL = BUILD_API_URL || 'https://labelcheck-server.onrender.com';

// The demo server runs on a free tier that sleeps when idle; waking it can take ~50 s.
const DEFAULT_TIMEOUT_MS = 70000;
const SCAN_TIMEOUT_MS = 120000;

// Create axios instance
const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: DEFAULT_TIMEOUT_MS,
});

// Append a local image to multipart form data. Native uploads take a { uri, type, name }
// object; browsers need a real Blob, so the object/asset URL is fetched first.
export const appendImage = async (formData, field, uri, filename) => {
  if (Platform.OS === 'web') {
    const blob = await (await fetch(uri)).blob();
    formData.append(field, blob, filename);
  } else {
    formData.append(field, { uri, type: 'image/jpeg', name: filename });
  }
};

// Browsers must set the multipart boundary themselves, so only set the header on native.
const multipartHeaders = () =>
  Platform.OS === 'web' ? {} : { 'Content-Type': 'multipart/form-data' };

// Lightweight health check, used to detect (and explain) a sleeping demo server.
export const pingServer = async () => {
  await api.get('/ping', { timeout: DEFAULT_TIMEOUT_MS });
  return true;
};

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
  
  // School management for superadmin
  getSchoolDetails: async (schoolId) => {
    const response = await api.get(`/auth/schools/${schoolId}`);
    return response.data;
  },
  
  addSchool: async (schoolData) => {
    const response = await api.post('/auth/schools/add', schoolData);
    return response.data;
  },
  
  updateSchool: async (schoolId, schoolData) => {
    const response = await api.put(`/auth/schools/${schoolId}`, schoolData);
    return response.data;
  },
  
  deleteSchool: async (schoolId) => {
    const response = await api.delete(`/auth/schools/${schoolId}`);
    return response.data;
  },
  getMapSchools: async () => {
    const response = await api.get('/auth/map/schools');
    return response.data;
  },
  getHistoryBySchool: async (schoolName) => {
    const response = await api.get(`/auth/history?school=${encodeURIComponent(schoolName)}`);
    return response.data;
  },
  
  exportHistory: async (schools = null) => {
    // For superadmin: schools is comma-separated string or array
    // For admin: schools is null (uses their own school)
    const params = schools ? { schools: Array.isArray(schools) ? schools.join(',') : schools } : {};
    const response = await api.get('/auth/export', {
      params,
      responseType: 'arraybuffer', // Use arraybuffer for binary data in React Native
    });
    return response.data;
  },
};

// Scan API calls
export const scanAPI = {
  scanImage: async (imageUri) => {
    const formData = new FormData();
    await appendImage(formData, 'labelImage', imageUri, 'label.jpg');

    const response = await api.post('/scan', formData, {
      headers: multipartHeaders(),
      timeout: SCAN_TIMEOUT_MS,
    });
    return response.data;
  },
  // Re-classify nutrient values the user entered or corrected by hand.
  classify: async (values) => {
    const response = await api.post('/classify', values);
    return response.data;
  },
  getHistory: async () => {
    const response = await api.get('/auth/history');
    return response.data;
  },
  saveResult: async (scanResult, foodName, productCategory) => {
    // Save scan result to backend with foodName and productCategory
    const response = await api.post('/scan/save', {
      foodName,
      productCategory,
      scanResult,
      imageUri: scanResult.imageUri || null,
    });
    return response.data;
  },
  updateFoodName: async (id, foodName) => {
    const response = await api.patch(`/auth/history/${id}`, { foodName });
    return response.data;
  },
  
  deleteHistoryBulk: async (ids) => {
    const response = await api.delete('/auth/history/bulk', { data: { ids } });
    return response.data;
  },
  
  // Report-related API calls
  getSchools: async () => {
    const response = await api.get('/reports/schools');
    return response.data;
  },
  
  searchSchools: async (query) => {
    const response = await api.get(`/reports/schools/search?query=${encodeURIComponent(query)}`);
    return response.data;
  },
  
  submitReport: async (formData) => {
    const response = await api.post('/reports/submit', formData, {
      headers: multipartHeaders(),
      timeout: SCAN_TIMEOUT_MS,
    });
    return response.data;
  },
  
  validateLocation: async (latitude, longitude) => {
    const response = await api.post('/reports/validate-location', {
      latitude,
      longitude
    });
    return response.data;
  },
  
  // Superadmin report management
  getReports: async (status = 'all', page = 1) => {
    const response = await api.get(`/reports?status=${status}&page=${page}`);
    return response.data;
  },
  
  getReportStats: async () => {
    const response = await api.get('/reports/stats');
    return response.data;
  },
  
  updateReportStatus: async (reportId, status, notes) => {
    const response = await api.patch(`/reports/${reportId}/status`, { status, adminNotes: notes });
    return response.data;
  },
  deleteReport: async (reportId) => {
    const response = await api.delete(`/reports/${reportId}`);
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