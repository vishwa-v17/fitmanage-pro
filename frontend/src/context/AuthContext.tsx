import React, { createContext, useContext, useState, useEffect } from 'react';
import api from '../api/client';
import { Admin } from '../types';

interface AuthContextType {
  admin: Admin | null;
  token: string | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  hasInitialAdmin: boolean | null;
  login: (token: string, adminData: Admin) => void;
  logout: () => Promise<void>;
  checkInitialAdmin: () => Promise<boolean>;
  refreshAdmin: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [admin, setAdmin] = useState<Admin | null>(null);
  const [token, setToken] = useState<string | null>(localStorage.getItem('fitmanage_token'));
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [hasInitialAdmin, setHasInitialAdmin] = useState<boolean | null>(null);

  const checkInitialAdmin = async (): Promise<boolean> => {
    try {
      const res = await api.get('/auth/check-initial');
      setHasInitialAdmin(res.data.has_admin);
      return res.data.has_admin;
    } catch (err) {
      console.error('Failed to check initial admin:', err);
      return true; // Default to true on error to avoid showing setup mistakenly
    }
  };

  const refreshAdmin = async () => {
    try {
      const res = await api.get('/auth/me');
      setAdmin(res.data);
      localStorage.setItem('fitmanage_admin', JSON.stringify(res.data));
    } catch (err) {
      console.error('Failed to refresh admin profile:', err);
      logout();
    }
  };

  useEffect(() => {
    let isMounted = true;

    // Safety fallback: Never keep the app in loading state for more than 3.5 seconds
    const safetyTimer = setTimeout(() => {
      if (isMounted) {
        setIsLoading(false);
      }
    }, 3500);

    const initAuth = async () => {
      try {
        const savedToken = localStorage.getItem('fitmanage_token');
        const savedAdmin = localStorage.getItem('fitmanage_admin');

        // Check initial admin in the background without blocking the UI
        checkInitialAdmin().catch(() => {});

        if (savedToken) {
          if (savedAdmin) {
            try {
              setAdmin(JSON.parse(savedAdmin));
            } catch {
              // Ignore parse error
            }
          }
          // Verify token with backend
          try {
            const res = await api.get('/auth/me');
            if (isMounted) {
              setAdmin(res.data);
              localStorage.setItem('fitmanage_admin', JSON.stringify(res.data));
            }
          } catch {
            if (isMounted) {
              localStorage.removeItem('fitmanage_token');
              localStorage.removeItem('fitmanage_admin');
              setAdmin(null);
              setToken(null);
            }
          }
        }
      } catch (err) {
        console.error('initAuth error:', err);
      } finally {
        if (isMounted) {
          setIsLoading(false);
          clearTimeout(safetyTimer);
        }
      }
    };

    initAuth();

    return () => {
      isMounted = false;
      clearTimeout(safetyTimer);
    };
  }, []);

  const login = (newToken: string, adminData: Admin) => {
    localStorage.setItem('fitmanage_token', newToken);
    localStorage.setItem('fitmanage_admin', JSON.stringify(adminData));
    setToken(newToken);
    setAdmin(adminData);
    setHasInitialAdmin(true);
  };

  const logout = async () => {
    try {
      await api.post('/auth/logout');
    } catch {
      // Ignore network errors on logout
    }
    localStorage.removeItem('fitmanage_token');
    localStorage.removeItem('fitmanage_admin');
    setToken(null);
    setAdmin(null);
  };

  return (
    <AuthContext.Provider
      value={{
        admin,
        token,
        isAuthenticated: !!admin,
        isLoading,
        hasInitialAdmin,
        login,
        logout,
        checkInitialAdmin,
        refreshAdmin,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};

