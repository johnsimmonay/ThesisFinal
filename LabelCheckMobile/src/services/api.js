import axios from 'axios';
import AsyncStorage from '@react-native-async-storage/async-storage';

export const API_BASE_URL = 'https://thesisfinal-grii.onrender.com';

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
  updateFoodName: async (id, foodName, productCategory) => {
    const payload = { foodName };
    if (productCategory) payload.productCategory = productCategory;
    try {
      const response = await api.patch(`/auth/history/${id}`, payload);
      return response.data;
    } catch (err) {
      // Fallback: if server doesn't support productCategory yet, retry with only foodName
      if (productCategory) {
        const response = await api.patch(`/auth/history/${id}`, { foodName });
        return response.data;
      }
      throw err;
    }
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
      headers: {
        'Content-Type': 'multipart/form-data',
      },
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