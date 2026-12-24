import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { ThemeProvider } from './context/ThemeContext';
import { AuthProvider } from './context/AuthContext';
import { ToastProvider } from './context/ToastContext';
import { DemoProvider } from './context/DemoContext';
import { SidebarLayout } from './components/common/SidebarLayout';
import { Home } from './pages/Home';
import { MatchCentre } from './pages/MatchCentre';
import { AllMatches } from './pages/AllMatches';
import { Login } from './pages/Login';
import { Signup } from './pages/Signup';
import { Profile } from './pages/Profile';
import { Admin } from './pages/Admin';

export default function App() {
  return (
    <ThemeProvider>
      <BrowserRouter>
        <AuthProvider>
          <ToastProvider>
            <DemoProvider>
              <SidebarLayout>
                <Routes>
                  <Route path="/" element={<Home />} />
                  <Route path="/matches" element={<AllMatches />} />
                  <Route path="/match/:id" element={<MatchCentre />} />
                  <Route path="/login" element={<Login />} />
                  <Route path="/admin/login" element={<Login isAdminLogin />} />
                  <Route path="/signup" element={<Signup />} />
                  <Route path="/profile" element={<Profile />} />
                  <Route path="/admin" element={<Admin />} />
                  <Route path="*" element={<Navigate to="/" replace />} />
                </Routes>
              </SidebarLayout>
            </DemoProvider>
          </ToastProvider>
        </AuthProvider>
      </BrowserRouter>
    </ThemeProvider>
  );
}
