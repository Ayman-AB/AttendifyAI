'use client';

import { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { Professor } from '../services/api';

type UserRole = 'admin' | 'professor' | null;

interface AuthContextType {
  user: Professor | null;
  role: UserRole;
  isAuthenticated: boolean;
  isLoading: boolean;
  login: (professor: Professor) => void;
  loginAsAdmin: () => void;
  logout: () => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<Professor | null>(null);
  const [role, setRole] = useState<UserRole>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    // Check for stored session
    try {
      const storedUser = localStorage.getItem('attendify_user');
      const storedRole = localStorage.getItem('attendify_role') as UserRole;

      if (storedUser && storedRole) {
        setUser(JSON.parse(storedUser));
        setRole(storedRole);
      }
    } catch (e) {
      console.error('Failed to parse auth info from storage', e);
    } finally {
      setIsLoading(false);
    }
  }, []);

  const login = (professor: Professor) => {
    setUser(professor);
    setRole('professor');
    localStorage.setItem('attendify_user', JSON.stringify(professor));
    localStorage.setItem('attendify_role', 'professor');
  };

  const loginAsAdmin = () => {
    setUser(null);
    setRole('admin');
    localStorage.setItem('attendify_role', 'admin');
    localStorage.removeItem('attendify_user');
  };

  const logout = () => {
    setUser(null);
    setRole(null);
    localStorage.removeItem('attendify_user');
    localStorage.removeItem('attendify_role');
  };

  return (
    <AuthContext.Provider value={{
      user,
      role,
      isAuthenticated: role !== null,
      isLoading,
      login,
      loginAsAdmin,
      logout,
    }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
