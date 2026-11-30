import axios from 'axios';
import { Capacitor } from '@capacitor/core';
import { getAuthToken } from './authStorage';

const configuredApiUrl = import.meta.env.VITE_API_URL?.trim();
const isNative = Capacitor.isNativePlatform();

const api = axios.create({
  baseURL: configuredApiUrl || '/api',
  headers: {
    'Content-Type': 'application/json',
  },
});

export const getProfileImageUrl = (imagePath) => {
  if (typeof imagePath !== 'string' || !imagePath.trim()) return '';
  if (isNative && !configuredApiUrl) return '';
  const apiOrigin = new URL(configuredApiUrl || window.location.origin, window.location.origin).origin;
  const imageUrl = new URL(imagePath, apiOrigin);
  return ['http:', 'https:'].includes(imageUrl.protocol) ? imageUrl.href : '';
};

api.interceptors.request.use(async (config) => {
  if (isNative && !configuredApiUrl) {
    throw new Error('Set VITE_API_URL to your publicly reachable HTTPS backend API before building the Android app.');
  }

  if (isNative || import.meta.env.PROD) {
    let apiUrl;
    try {
      apiUrl = configuredApiUrl ? new URL(configuredApiUrl) : null;
    } catch {
      throw new Error('VITE_API_URL must be a valid absolute URL.');
    }

    if (apiUrl && apiUrl.protocol !== 'https:') {
      throw new Error('VITE_API_URL must use HTTPS for Android and production builds.');
    }

    if (apiUrl && ['localhost', '127.0.0.1', '::1'].includes(apiUrl.hostname)) {
      throw new Error('VITE_API_URL must not point to localhost in Android or production builds.');
    }
  }

  const token = await getAuthToken();
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }

  return config;
});

export default api;
