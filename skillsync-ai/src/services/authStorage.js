import { Capacitor } from '@capacitor/core';
import { SecureStorage } from '@aparajita/capacitor-secure-storage';

const isNative = Capacitor.isNativePlatform();
let secureStorageReady;

const prepareSecureStorage = () => {
  if (!secureStorageReady) {
    secureStorageReady = SecureStorage.setKeyPrefix('skillsync-ai_');
  }
  return secureStorageReady;
};

export const getAuthToken = async () => {
  if (!isNative) return localStorage.getItem('skillsync-token') || '';
  await prepareSecureStorage();
  return (await SecureStorage.getItem('skillsync-token')) || '';
};

export const setAuthToken = async (token) => {
  if (!isNative) {
    localStorage.setItem('skillsync-token', token);
    return;
  }
  await prepareSecureStorage();
  await SecureStorage.setItem('skillsync-token', token);
};

export const clearAuthToken = async () => {
  if (!isNative) {
    localStorage.removeItem('skillsync-token');
    return;
  }
  await prepareSecureStorage();
  await SecureStorage.removeItem('skillsync-token');
};

export { isNative };
