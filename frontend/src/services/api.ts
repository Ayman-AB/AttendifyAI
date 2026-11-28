import { toast } from 'sonner';

export interface Student {
  student_id: number;
  name: string;
  email: string;
  class: string;
  created_at: string;
  photos_count?: number;
}

export interface StudentAccount {
  student_id: number;
  student_name: string;
  email: string;
  class: string;
}

export interface StudentAttendanceRecord {
  attendance_id: number;
  session_id: number;
  session_date: string;
  course_name: string;
  class?: string;
  class_name?: string;
  status: 'present' | 'absent';
  justification_status?: 'pending' | 'approved' | 'rejected' | null;
  checked_at: string;
}

export interface StudentAbsence {
  attendance_id: number;
  attendance_status: 'present' | 'absent';
  session_id: number;
  session_date: string;
  course_name: string | null;
  class_name: string | null;
  justification_id: number | null;
  reason: string | null;
  explanation: string | null;
  justification_status: 'pending' | 'approved' | 'rejected' | null;
  admin_response: string | null;
  submitted_at: string | null;
  reviewed_at: string | null;
  evidence_filename: string | null;
}

export interface AdminJustification extends StudentAbsence {
  student_id: number;
  student_name: string;
  student_email: string | null;
  student_class: string | null;
  justification_id: number;
  reason: string;
  explanation: string;
  justification_status: 'pending' | 'approved' | 'rejected';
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
  student_id?: number | null;
  class?: string | null;
}

export interface AttendanceStudent {
  attendance_id?: number;
  student_id: number;
  name: string;
  status: string;
  confidence?: number;
  email?: string;
}

export interface ClassRecord {
  id: number;
  name: string;
  code: string;
  filiere_code: string;
  filiere_name: string;
  year: string;
  term: string;
  student_ids: number[];
  professor_ids: number[];
}

export interface AttendanceClassOption {
  id: number;
  name: string;
  code: string;
  student_count: number;
}

export interface FiliereOption {
  code: string;
  name: string;
  note: string | null;
  years: Array<{ value: string; label: string }>;
}

export interface DashboardStats {
  total_students: number;
  total_professors: number;
  total_classes: number;
  sessions_this_month: number;
  attendance_rate: number;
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

export interface StudentCourseStat {
  course_name: string;
  total_sessions: number;
  present_count: number;
  absent_count: number;
  excused_count: number;
  attendance_rate: number;
}

export interface StudentAttendanceSummaryResponse {
  success: boolean;
  student?: {
    student_id: number;
    name: string;
    email: string;
    class: string;
  };
  attendance_history: StudentAttendanceRecord[];
  total_sessions: number;
  present_count: number;
  absent_count: number;
  excused_count?: number;
  attendance_rate?: number;
  course_stats?: StudentCourseStat[];
}

export interface CheckInRosterStudent {
  attendance_id?: number | null;
  student_id: number;
  name: string;
  email: string;
  status: 'present' | 'pending' | 'absent';
  confidence?: number;
}

export interface CheckInStartResponse {
  success: boolean;
  session_id: number;
  session_date: string;
  course_name: string;
  class: string;
  total_students: number;
  present_count: number;
  pending_count: number;
  checked_in_students: CheckInRosterStudent[];
  pending_students: CheckInRosterStudent[];
}

export interface CheckInScanResponse {
  success: boolean;
  face_detected: boolean;
  recognized: boolean;
  already_checked_in?: boolean;
  action?: string;
  message: string;
  student?: CheckInRosterStudent;
  present_count: number;
  pending_count: number;
  total_students: number;
  checked_in_students: CheckInRosterStudent[];
  pending_students: CheckInRosterStudent[];
}

export interface AppNotification {
  notification_id: number;
  type: 'absence_recorded' | 'justification_submitted' | 'justification_validated' | 'justification_rejected';
  title: string;
  message: string;
  link: string | null;
  is_read: boolean;
  created_at: string;
}
async function request<T = any>(endpoint: string, options: RequestInit = {}): Promise<T> {
  const headers = new Headers(options.headers || {});

  if (options.body && !(options.body instanceof FormData)) {
    if (!headers.has('Content-Type')) {
      headers.set('Content-Type', 'application/json');
    }
  }

  let response: Response;
  try {
    response = await fetch(endpoint, {
      ...options,
      headers,
      credentials: 'include',
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Erreur de connexion au serveur';
    toast.error(message, { id: `attendify-error-${message}` });
    throw error;
  }

  if (!response.ok) {
    const isPublicPage =
      typeof window !== 'undefined' &&
      (window.location.pathname === '/' ||
        window.location.pathname.startsWith('/login'));

    if (
      response.status === 401 &&
      endpoint !== '/api/auth/login' &&
      endpoint !== '/api/auth/me' &&
      !isPublicPage
    ) {
      if (typeof window !== 'undefined') {
        window.location.href = '/login';
      }
    }
    let body: any = {};
    try {
      body = await response.json();
    } catch {
      // ignore
    }
    let errorMsg = body.message;
    if (!errorMsg && body.detail) {
      errorMsg = Array.isArray(body.detail)
        ? body.detail.map((d: any) => d.msg || JSON.stringify(d)).join(', ')
        : (typeof body.detail === 'string' ? body.detail : null);
    }
    const error: any = new Error(errorMsg ?? 'Erreur');
    error.status = response.status;
    if (!(response.status === 401 && endpoint === '/api/auth/me')) {
      toast.error(error.message, { id: `attendify-error-${error.message}` });
    }
    throw error;
  }

  return response.json();
}

export const api = {
  async checkHealth() {
    return request('/api/health');
  },

  async getDashboardStats(): Promise<{ success: boolean; stats: DashboardStats }> {
    return request('/api/dashboard/stats');
  },

  async getStudentDashboardStats(): Promise<StudentAttendanceSummaryResponse> {
    return request('/api/dashboard/student/stats');
  },

  // Student endpoints
  async getStudentAttendance(studentId: number): Promise<StudentAttendanceSummaryResponse> {
    return request(`/api/attendance/student/${studentId}`);
  },

  async getMyJustifications(): Promise<{ success: boolean; absences: StudentAbsence[] }> {
    return request('/api/justifications/mine');
  },

  async submitJustification(data: {
    attendance_id: number;
    reason: string;
    explanation: string;
    evidence?: File | null;
  }): Promise<{ success: boolean; justification_id: number }> {
    const formData = new FormData();
    formData.set('attendance_id', String(data.attendance_id));
    formData.set('reason', data.reason);
    formData.set('explanation', data.explanation);
    if (data.evidence) {
      formData.set('evidence', data.evidence);
    }
    return request('/api/justifications', {
      method: 'POST',
      body: formData,
    });
  },

  async getAdminJustifications(): Promise<{
    success: boolean;
    justifications: AdminJustification[];
  }> {
    return request('/api/justifications/admin');
  },

  async reviewJustification(
    justificationId: number,
    status: 'approved' | 'rejected',
    admin_response: string
  ): Promise<{ success: boolean; message: string }> {
    return request(`/api/justifications/${justificationId}/review`, {
      method: 'PATCH',
      body: JSON.stringify({ status, admin_response }),
    });
  },

  async registerStudent(formData: FormData): Promise<{
    success: boolean;
    message?: string;
    student_id?: number;
    photos_analyzed?: number;
    duplicates_skipped?: number;
  }> {
    return request('/api/students/register', {
      method: 'POST',
      body: formData,
    });
  },

  async getAllStudents(): Promise<{ success: boolean; students: Student[] }> {
    return request('/api/students');
  },

  async updateStudent(
    updatedStudent: Pick<Student, 'student_id' | 'name' | 'email'> & {
      class_id?: number | null;
    }
  ): Promise<{ success: boolean; message?: string }> {
    return request(`/api/students/update/${updatedStudent.student_id}`, {
      method: 'PUT',
      body: JSON.stringify({
        name: updatedStudent.name,
        email: updatedStudent.email,
        ...(updatedStudent.class_id !== undefined
          ? { class_id: updatedStudent.class_id }
          : {}),
      }),
    });
  },

  async updateStudentWithPhotos(
    studentId: number,
    formData: FormData
  ): Promise<{
    success: boolean;
    photos_added: number;
    duplicates_skipped: number;
  }> {
    return request(`/api/students/update/${studentId}/photos`, {
      method: 'PUT',
      body: formData,
    });
  },

  async clearStudentFaceProfiles(
    studentId: number
  ): Promise<{ success: boolean; photos_cleared: number; message: string }> {
    return request(`/api/students/${studentId}/photos`, {
      method: 'DELETE',
    });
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

  async startCheckInSession(payload: {
    session_date: string;
    course_name: string;
    class_id?: number;
    all_students?: boolean;
  }): Promise<CheckInStartResponse> {
    return request('/api/attendance/checkin/start', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async scanCheckInFrame(formData: FormData): Promise<CheckInScanResponse> {
    return request('/api/attendance/checkin/scan', {
      method: 'POST',
      body: formData,
    });
  },

  async finishCheckInSession(sessionId: number): Promise<AttendanceResult> {
    return request('/api/attendance/checkin/finish', {
      method: 'POST',
      body: JSON.stringify({ session_id: sessionId }),
    });
  },

  async updateAttendanceStatus(attendanceId: number, status: 'present' | 'absent'): Promise<{ success: boolean; message: string }> {
    return request(`/api/attendance/${attendanceId}/status`, {
      method: 'PUT',
      body: JSON.stringify({ status }),
    });
  },

  async getAttendanceSessions(): Promise<{ success: boolean; sessions: any[] }> {
    return request('/api/attendance/sessions');
  },

  async getAbsentsSummary(className?: string): Promise<{ success: boolean; absents: any[]; total_absents: number }> {
    const url = className ? `/api/attendance/absents?class_name=${encodeURIComponent(className)}` : '/api/attendance/absents';
    return request(url);
  },

  async getSessionDetail(sessionId: number): Promise<any> {
    return request(`/api/attendance/session/${sessionId}`);
  },

  // Professor endpoints
  async registerProfessor(data: {
    name: string;
    email: string;
    password: string;
    department?: string;
    subject?: string;
    class_ids?: number[];
  }): Promise<{ success: boolean; message: string; professor_id: number }> {
    return request('/api/professors', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  async getAllProfessors(): Promise<{ success: boolean; professors: Professor[] }> {
    return request('/api/professors');
  },

  async getClasses(): Promise<{ success: boolean; classes: ClassRecord[] }> {
    return request('/api/classes');
  },

  async getAttendanceClassOptions(): Promise<{
    success: boolean;
    classes: AttendanceClassOption[];
  }> {
    return request('/api/classes/attendance-options');
  },

  async getClassOptions(): Promise<{ success: boolean; filieres: FiliereOption[] }> {
    return request('/api/classes/options');
  },

  async createClass(data: {
    filiere_code: string;
    year: string;
    term: string;
  }): Promise<{ success: boolean; class: ClassRecord }> {
    return request('/api/classes', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  async updateClassAssignments(
    classId: number,
    data: { student_ids: number[]; professor_ids: number[] }
  ): Promise<{ success: boolean; class: ClassRecord }> {
    return request(`/api/classes/${classId}/assignments`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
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
    class_ids?: number[];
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

  // Notification endpoints
  async getNotifications(limit = 20): Promise<{
    success: boolean;
    notifications: AppNotification[];
    unread_count: number;
  }> {
    return request(`/api/notifications?limit=${limit}`);
  },

  async markNotificationRead(id: number): Promise<{ success: boolean; message?: string }> {
    return request(`/api/notifications/${id}/read`, {
      method: 'PUT',
    });
  },

  async markAllNotificationsRead(): Promise<{ success: boolean; message?: string }> {
    return request('/api/notifications/read-all', {
      method: 'PUT',
    });
  },
};
