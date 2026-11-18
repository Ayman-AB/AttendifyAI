export interface Student {
  student_id: number;
  name: string;
  email: string;
  class: string;
  created_at: string;
}

export interface Professor {
  professor_id: number;
  professor_name: string;
  email: string;
  department: string | null;
  subject: string | null;
  is_active: boolean;
  created_at: string;
}

export interface User {
  user_id: number;
  email: string;
  full_name: string;
  role: 'admin' | 'professor' | 'student';
  professor_id?: number;
  professor_name?: string;
  department?: string | null;
  subject?: string | null;
}

export interface AttendanceStudent {
  attendance_id?: number;
  student_id: number;
  name: string;
  status: string;
  confidence?: number;
  email?: string;
}
export interface AttendanceResult {
  success: boolean;
  message: string;
  session_id: number;
  saved_to_db?: boolean;
  total_students: number;
  present: number;
  absent: number;
  present_students: AttendanceStudent[];
  absent_students: AttendanceStudent[];
}

async function request<T = any>(endpoint: string, options: RequestInit = {}): Promise<T> {
  if (endpoint === '/api/students') {
    endpoint = '/api/students/';
  }

  const headers = new Headers(options.headers || {});

  if (options.body && !(options.body instanceof FormData)) {
    if (!headers.has('Content-Type')) {
      headers.set('Content-Type', 'application/json');
    }
  }

  const response = await fetch(endpoint, {
    ...options,
    headers,
    credentials: 'include',
  });

  if (!response.ok) {
    if (response.status === 401 && endpoint !== '/api/auth/login' && endpoint !== '/api/auth/me') {
      if (typeof window !== 'undefined' && !window.location.pathname.startsWith('/login')) {
        window.location.href = '/login';
      }
    }
    let body: any = {};
    try {
      body = await response.json();
    } catch {
      // ignore
    }
    const error: any = new Error(body.message ?? body.detail ?? 'Erreur');
    error.status = response.status;
    throw error;
  }

  return response.json();
}

export const api = {
  // Health check
  async checkHealth() {
    return request('/api/health');
  },

  // Student endpoints
  async registerStudent(formData: FormData) {
    return request('/api/students/register', {
      method: 'POST',
      body: formData,
    });
  },

  async getAllStudents(): Promise<{ success: boolean; students: Student[] }> {
    return request('/api/students/');
  },

  async getStudentsByClass(className: string): Promise<{ success: boolean; students: Student[] }> {
    return request(`/api/students/class/${className}`);
  },

  async deleteStudent(studentId: number): Promise<{ success: boolean; message: string }> {
    return request(`/api/students/${studentId}`, {
      method: 'DELETE',
    });
  },

  // Attendance endpoints
  async verifyAttendance(formData: FormData): Promise<AttendanceResult> {
    return request('/api/attendance/verify', {
      method: 'POST',
      body: formData,
    });
  },

  async updateAttendanceStatus(attendanceId: number, status: 'present' | 'absent'): Promise<{ success: boolean; message: string }> {
    return request(`/api/attendance/${attendanceId}/status`, {
      method: 'PUT',
      body: JSON.stringify({ status }),
    });
  },

  // Professor endpoints
  async registerProfessor(data: {
    name: string;
    email: string;
    password: string;
    department?: string;
    subject?: string;
  }): Promise<{ success: boolean; message: string; professor_id: number }> {
    return request('/api/professors/', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  async getAllProfessors(): Promise<{ success: boolean; professors: Professor[] }> {
    return request('/api/professors/');
  },

  async getProfessor(professorId: number): Promise<{ success: boolean; professor: Professor }> {
    return request(`/api/professors/${professorId}`);
  },

  async updateProfessor(professorId: number, data: {
    name?: string;
    email?: string;
    department?: string;
    subject?: string;
    is_active?: boolean;
  }): Promise<{ success: boolean; message: string }> {
    return request(`/api/professors/${professorId}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  },

  async deleteProfessor(professorId: number): Promise<{ success: boolean; message: string }> {
    return request(`/api/professors/${professorId}`, {
      method: 'DELETE',
    });
  },

  // Auth endpoints
  async login(email: string, password: string): Promise<{ success: boolean; user: User }> {
    return request('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
  },

  async logout(): Promise<{ success: boolean; message: string }> {
    return request('/api/auth/logout', {
      method: 'POST',
    });
  },

  async me(): Promise<{ success: boolean; user: User }> {
    return request('/api/auth/me');
  },

  async changePassword(current_password: string, new_password: string): Promise<{ success: boolean; message: string }> {
    return request('/api/auth/change-password', {
      method: 'POST',
      body: JSON.stringify({ current_password, new_password }),
    });
  },
};
