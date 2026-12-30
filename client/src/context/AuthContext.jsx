import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import api from '../api';

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState(null);

  const showToast = useCallback((message, type = 'success') => {
    setToast({ message, type, id: Date.now() });
    setTimeout(() => {
      setToast((prev) => (prev && Date.now() - prev.id >= 3400 ? null : prev));
    }, 3500);
  }, []);

  const refreshMe = useCallback(async () => {
    const token = localStorage.getItem('civiclens_token');
    if (!token) {
      setUser(null);
      setLoading(false);
      return;
    }
    try {
      const { data } = await api.get('/auth/me');
      setUser(data.user);
    } catch (_err) {
      localStorage.removeItem('civiclens_token');
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshMe();
  }, [refreshMe]);

  useEffect(() => {
    const handleExpired = () => {
      setUser(null);
      showToast('Session expired after database refresh. Please click Demo: Arjun or GHMC Admin.', 'info');
    };
    window.addEventListener('civiclens:auth-expired', handleExpired);
    return () => window.removeEventListener('civiclens:auth-expired', handleExpired);
  }, [showToast]);

  const login = async (email, password) => {
    const { data } = await api.post('/auth/login', { email, password });
    localStorage.setItem('civiclens_token', data.token);
    setUser(data.user);
    return data.user;
  };

  const register = async (name, email, password) => {
    const { data } = await api.post('/auth/register', { name, email, password });
    localStorage.setItem('civiclens_token', data.token);
    setUser(data.user);
    return data.user;
  };

  const registerOfficial = async ({ name, email, password, adminCode, ward }) => {
    const { data } = await api.post('/auth/register-official', {
      name,
      email,
      password,
      adminCode,
      ward,
    });
    localStorage.setItem('civiclens_token', data.token);
    setUser(data.user);
    return data.user;
  };

  const logout = () => {
    localStorage.removeItem('civiclens_token');
    setUser(null);
    showToast('Signed out successfully.', 'info');
  };

  const demoSwitch = async (roleType) => {
    const creds =
      roleType === 'admin'
        ? { email: 'admin@civiclens.gov.in', password: 'password123', label: 'GHMC Admin' }
        : { email: 'arjun@civiclens.in', password: 'password123', label: 'Arjun Reddy (Citizen)' };

    const loggedInUser = await login(creds.email, creds.password);
    showToast(`Switched to ${creds.label}`, 'success');
    return loggedInUser;
  };

  const updateUserState = (updatedUser) => {
    if (updatedUser) {
      setUser((prev) => ({ ...prev, ...updatedUser }));
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        login,
        register,
        registerOfficial,
        logout,
        demoSwitch,
        refreshMe,
        updateUserState,
        toast,
        showToast,
      }}
    >
      {children}
      {toast && (
        <div className="fixed top-20 right-4 z-[9999] max-w-sm animate-bounce-once">
          <div
            className={`px-4 py-3 rounded-xl shadow-elevated border text-sm font-medium flex items-center gap-2 ${
              toast.type === 'error'
                ? 'bg-red-600 text-white border-red-500'
                : toast.type === 'info'
                  ? 'bg-slate-900 text-white border-slate-700'
                  : 'bg-emerald-600 text-white border-emerald-500'
            }`}
          >
            <span>{toast.message}</span>
          </div>
        </div>
      )}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
};

