import axios from 'axios';

const API_BASE = import.meta.env.VITE_API_URL || '/api/v1';

const api = axios.create({
  baseURL: API_BASE,
  timeout: 30000,
});

// Request interceptor - attach JWT
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('access_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Response interceptor - auto refresh on 401
api.interceptors.response.use(
  (res) => res,
  async (error) => {
    const originalRequest = error.config;
    if (error.response?.status === 401 && !originalRequest._retry) {
      originalRequest._retry = true;
      const refreshToken = localStorage.getItem('refresh_token');
      if (refreshToken) {
        try {
          const resp = await axios.post(`${API_BASE}/auth/refresh`, null, {
            params: { refresh_token: refreshToken },
          });
          const newToken = resp.data.access_token;
          localStorage.setItem('access_token', newToken);
          originalRequest.headers.Authorization = `Bearer ${newToken}`;
          return api(originalRequest);
        } catch {
          localStorage.clear();
          window.location.href = '/login';
        }
      }
    }
    return Promise.reject(error);
  }
);

// Auth APIs
export const authAPI = {
  sendOTP: (phone) => api.post('/auth/send-otp', { phone }),
  verifyOTP: (phone, otp) => api.post('/auth/verify-otp', { phone, otp }),
  registerPatient: (data) => api.post('/auth/register/patient', data),
  registerStaff: (data) => api.post('/auth/register/staff', data),
  login: (phone, password) => api.post('/auth/login', { phone, password }),
};

// Patient APIs
export const patientAPI = {
  getProfile: () => api.get('/patients/me'),
  getHealthCard: () => api.get('/patients/me/health-card'),
  getDiagnoses: () => api.get('/patients/me/diagnoses'),
  scanQR: (token) => api.get(`/patients/scan/${token}`),
  searchByCode: (code) => api.get(`/patients/search?q=${code}`),
};

// Diagnosis APIs
export const diagnosisAPI = {
  create: (data) => api.post('/diagnoses/', data),
  update: (id, data) => api.patch(`/diagnoses/${id}`, data),
  getForPatient: (patientId) => api.get(`/diagnoses/patient/${patientId}`),
};

// Admin APIs
export const adminAPI = {
  getStats: () => api.get('/admin/stats'),
  getDiseaseTrends: (disease, days) => api.get(`/admin/disease-trends?disease=${disease}&days=${days}`),
  getGeoHeatmap: (days, disease) => api.get(`/admin/geo-heatmap?days=${days}${disease ? `&disease=${disease}` : ''}`),
  getOutbreaks: (activeOnly = true) => api.get(`/admin/outbreaks?active_only=${activeOnly}`),
  resolveOutbreak: (id) => api.patch(`/admin/outbreaks/${id}/resolve`),
  getRecoveryRate: (days) => api.get(`/admin/recovery-rate?days=${days}`),
};

// Hospitals
export const hospitalAPI = {
  list: () => api.get('/hospitals/'),
  create: (data) => api.post('/hospitals/', data),
};

export default api;
