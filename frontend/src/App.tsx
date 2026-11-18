import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { ThemeProvider } from './context/ThemeContext';
import { AuthProvider, useAuth } from './context/AuthContext';

// Layouts
import AdminLayout from './components/AdminLayout';
import ProfessorLayout from './components/ProfessorLayout';
import StudentLayout from './components/StudentLayout';

// Pages
import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import RegisterStudent from './pages/RegisterStudent';
import StudentsList from './pages/StudentsList';
import Absences from './pages/Absences';
import ProfessorsList from './pages/ProfessorsList';
import Classes from './pages/Classes';
import ProfessorDashboard from './pages/ProfessorDashboard';
import StudentDashboard from './pages/StudentDashboard';
import StudentAttendance from './pages/StudentAttendance';
import StudentJustifications from './pages/StudentJustifications';

// Protected Route Components
function AdminRoute({ children }: { children: React.ReactNode }) {
  const { role } = useAuth();
  if (role !== 'admin') {
    return <Navigate to="/login" replace />;
  }
  return <AdminLayout>{children}</AdminLayout>;
}

function ProfessorRoute({ children }: { children: React.ReactNode }) {
  const { role } = useAuth();
  if (role !== 'professor') {
    return <Navigate to="/login" replace />;
  }
  return <ProfessorLayout>{children}</ProfessorLayout>;
}

function StudentRoute({ children }: { children: React.ReactNode }) {
  const { role } = useAuth();
  if (role !== 'student') {
    return <Navigate to="/login" replace />;
  }
  return <StudentLayout>{children}</StudentLayout>;
}

function AppRoutes() {
  const { role } = useAuth();

  return (
    <Routes>
      {/* Public Route */}
      <Route path="/login" element={
        role === 'admin' ? <Navigate to="/admin" replace /> :
        role === 'professor' ? <Navigate to="/professor" replace /> :
        role === 'student' ? <Navigate to="/student" replace /> :
        <Login />
      } />

      {/* Admin Routes */}
      <Route path="/admin" element={<AdminRoute><Dashboard /></AdminRoute>} />
      <Route path="/admin/students" element={<AdminRoute><StudentsList /></AdminRoute>} />
      <Route path="/admin/absences" element={<AdminRoute><Absences /></AdminRoute>} />
      <Route path="/admin/professors" element={<AdminRoute><ProfessorsList /></AdminRoute>} />
      <Route path="/admin/classes" element={<AdminRoute><Classes /></AdminRoute>} />

      {/* Professor Routes */}
      <Route path="/professor" element={<ProfessorRoute><ProfessorDashboard /></ProfessorRoute>} />

      {/* Student Routes */}
      <Route path="/student" element={<StudentRoute><StudentDashboard /></StudentRoute>} />
      <Route path="/student/attendance" element={<StudentRoute><StudentAttendance /></StudentRoute>} />
      <Route path="/student/justifications" element={<StudentRoute><StudentJustifications /></StudentRoute>} />

      {/* Default redirect */}
      <Route path="*" element={<Navigate to="/login" replace />} />
    </Routes>
  );
}

function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <Router>
          <AppRoutes />
        </Router>
      </AuthProvider>
    </ThemeProvider>
  );
}

export default App;
