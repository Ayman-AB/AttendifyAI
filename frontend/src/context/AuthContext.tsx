'use client';

import { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { api, User, StudentAccount } from '../services/api';

type UserRole = 'admin' | 'professor' | 'student' | null;

interface AuthContextType {
  user: User | null;
  student: StudentAccount | null;
  role: UserRole;
  isAuthenticated: boolean;
  isLoading: boolean;
  error: string | null;
  login: (email: string, password: string) => Promise<User>;
  loginAsStudent: (student: StudentAccount) => void;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [student, setStudent] = useState<StudentAccount | null>(null);
  const [role, setRole] = useState<UserRole>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;
    api.me()
      .then((res) => {
        if (mounted && res.success && res.user) {
          const userData: User = {
            ...res.user,
            professor_name: res.user.professor_name || res.user.full_name,
          };
          setUser(userData);
          setRole(res.user.role);
          if (res.user.role === 'student') {
            if (res.user.student_id != null) {
              setStudent({
                student_id: res.user.student_id,
                student_name: res.user.full_name,
                email: res.user.email,
                class: res.user.class ?? '',
              });
              setError(null);
            } else {
              setStudent(null);
              setError('Student account is not linked');
            }
          } else {
            setStudent(null);
            setError(null);
          }
        }
      })
      .catch(async (err: unknown) => {
        const status =
          typeof err === 'object' && err !== null && 'status' in err
            ? (err as { status?: number }).status
            : undefined;
        if (status === 401) {
          if (mounted) {
            setUser(null);
            setStudent(null);
            setRole(null);
          }
        } else {
          if (mounted) {
            setError(err instanceof Error ? err.message : 'Server error');
          }
        }
      })
      .finally(() => {
        if (mounted) {
          setIsLoading(false);
        }
      });

    return () => {
      mounted = false;
    };
  }, []);

  const login = async (email: string, password: string): Promise<User> => {
    const res = await api.login(email, password);
    const userData: User = {
      ...res.user,
      professor_name: res.user.professor_name || res.user.full_name,
    };
    setUser(userData);
    if (res.user.role === 'student') {
      if (res.user.student_id != null) {
        setStudent({
          student_id: res.user.student_id,
          student_name: res.user.full_name,
          email: res.user.email,
          class: res.user.class ?? '',
        });
        setError(null);
      } else {
        setStudent(null);
        setError('Student account is not linked');
      }
    } else {
      setStudent(null);
      setError(null);
    }
    setRole(res.user.role);
    return userData;
  };

  const loginAsStudent = (s: StudentAccount) => {
    setStudent(s);
    setUser(null);
    setRole('student');
  };

  const logout = async () => {
    try {
      await api.logout();
    } finally {
      setUser(null);
      setStudent(null);
      setRole(null);
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        student,
        role,
        isAuthenticated: !!role,
        isLoading,
        error,
        login,
        loginAsStudent,
        logout,
      }}
    >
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
