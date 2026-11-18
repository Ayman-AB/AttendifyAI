import { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { Professor, StudentAccount } from '../services/api';

type UserRole = 'student' | 'admin' | 'professor' | null;

interface AuthContextType {
  user: Professor | null;
  student: StudentAccount | null;
  role: UserRole;
  isAuthenticated: boolean;
  login: (professor: Professor) => void;
  loginAsStudent: (student: StudentAccount) => void;
  loginAsAdmin: () => void;
  logout: () => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<Professor | null>(null);
  const [student, setStudent] = useState<StudentAccount | null>(null);
  const [role, setRole] = useState<UserRole>(null);

  useEffect(() => {
    // Check for stored session
    const storedUser = localStorage.getItem('attendify_user');
    const storedRole = localStorage.getItem('attendify_role') as UserRole;
    
    if (storedUser && storedRole) {
      if (storedRole === 'student') {
        setStudent(JSON.parse(storedUser));
      } else if (storedRole === 'professor') {
        setUser(JSON.parse(storedUser));
      }
      setRole(storedRole);
    }
  }, []);

  const login = (professor: Professor) => {
    setUser(professor);
    setStudent(null);
    setRole('professor');
    localStorage.setItem('attendify_user', JSON.stringify(professor));
    localStorage.setItem('attendify_role', 'professor');
  };

  const loginAsStudent = (student: StudentAccount) => {
    setUser(null);
    setStudent(student);
    setRole('student');
    localStorage.setItem('attendify_user', JSON.stringify(student));
    localStorage.setItem('attendify_role', 'student');
  };

  const loginAsAdmin = () => {
    setUser(null);
    setStudent(null);
    setRole('admin');
    localStorage.setItem('attendify_role', 'admin');
    localStorage.removeItem('attendify_user');
  };

  const logout = () => {
    setUser(null);
    setStudent(null);
    setRole(null);
    localStorage.removeItem('attendify_user');
    localStorage.removeItem('attendify_role');
  };

  return (
    <AuthContext.Provider value={{
      user,
      student,
      role,
      isAuthenticated: role !== null,
      login,
      loginAsStudent,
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
