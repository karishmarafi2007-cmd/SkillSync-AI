/* eslint-disable react-refresh/only-export-components */
import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import api from '../services/api';
import { clearAuthToken, getAuthToken, isNative, setAuthToken } from '../services/authStorage';

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(() => JSON.parse(localStorage.getItem('skillsync-user') || 'null'));
  const [token, setToken] = useState(() => (isNative ? '' : localStorage.getItem('skillsync-token') || ''));
  const [authReady, setAuthReady] = useState(!isNative);
  const [authError, setAuthError] = useState('');

  useEffect(() => {
    if (!isNative) return undefined;
    let active = true;

    getAuthToken()
      .then((storedToken) => {
        if (!active) return;
        setToken(storedToken);
        if (!storedToken) {
          setUser(null);
          localStorage.removeItem('skillsync-user');
        }
      })
      .catch((error) => {
        if (!active) return;
        setUser(null);
        setAuthError(error.message || 'Secure sign-in storage is unavailable.');
      })
      .finally(() => {
        if (active) setAuthReady(true);
      });

    return () => { active = false; };
  }, []);

  const register = async (payload) => {
    const { data } = await api.post('/auth/register', payload);
    await setAuthToken(data.token);
    setUser(data.user);
    setToken(data.token);
    localStorage.setItem('skillsync-user', JSON.stringify(data.user));
    setAuthError('');
    return data;
  };

  const login = async (payload) => {
    const { data } = await api.post('/auth/login', payload);
    await setAuthToken(data.token);
    setUser(data.user);
    setToken(data.token);
    localStorage.setItem('skillsync-user', JSON.stringify(data.user));
    setAuthError('');
    return data;
  };

  const logout = async () => {
    await clearAuthToken();
    setUser(null);
    setToken('');
    setAuthError('');
    localStorage.removeItem('skillsync-user');
    localStorage.removeItem('skillsync-recent-pages');
  };

  const updateProfile = async (payload) => {
    const { data } = await api.put('/users/profile', payload);
    setUser(data);
    localStorage.setItem('skillsync-user', JSON.stringify(data));
    return data;
  };

  const syncUser = (data) => {
    setUser(data);
    localStorage.setItem('skillsync-user', JSON.stringify(data));
  };

  const value = useMemo(
    () => ({ user, token, authReady, authError, register, login, logout, updateProfile, syncUser }),
    [user, token, authReady, authError]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export const useAuth = () => useContext(AuthContext);
