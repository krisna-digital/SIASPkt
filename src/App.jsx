import { BrowserRouter, Route, Routes } from 'react-router-dom'
import { MotionConfig } from 'motion/react'
import { AuthProvider } from './contexts/AuthContext.jsx'
import { SettingsProvider } from './contexts/SettingsContext.jsx'
import { ToastProvider } from './components/ui/Toast.jsx'
import { ConfirmProvider } from './components/ui/Confirm.jsx'
import { SmoothScrollProvider } from './components/system/SmoothScroll.jsx'
import { ErrorBoundary } from './components/system/ErrorBoundary.jsx'
import { RequireAuth, RequireRole, RootRedirect } from './components/system/RouteGuards.jsx'
import { AppLayout } from './components/layout/AppLayout.jsx'

import { LoginPage } from './pages/auth/LoginPage.jsx'
import { ForgotPasswordPage } from './pages/auth/ForgotPasswordPage.jsx'
import { ResetPasswordPage } from './pages/auth/ResetPasswordPage.jsx'
import { SetupPage } from './pages/auth/SetupPage.jsx'

import { StaffDashboardPage } from './pages/staff/StaffDashboardPage.jsx'
import { CreateLetterPage } from './pages/staff/CreateLetterPage.jsx'
import { StaffHistoryPage } from './pages/staff/StaffHistoryPage.jsx'
import { ProfilePage } from './pages/staff/ProfilePage.jsx'

import { PerbekelDashboardPage } from './pages/perbekel/PerbekelDashboardPage.jsx'
import { PerbekelLettersPage } from './pages/perbekel/PerbekelLettersPage.jsx'
import { EmployeesPage } from './pages/perbekel/EmployeesPage.jsx'
import { TemplatesPage } from './pages/perbekel/TemplatesPage.jsx'
import { SignaturePage } from './pages/perbekel/SignaturePage.jsx'
import { SettingsPage } from './pages/perbekel/SettingsPage.jsx'
import { ReportsPage } from './pages/perbekel/ReportsPage.jsx'
import { ActivityPage } from './pages/perbekel/ActivityPage.jsx'

import { LetterDetailPage } from './pages/shared/LetterDetailPage.jsx'
import { NotFoundPage } from './pages/NotFoundPage.jsx'

export function App() {
  return (
    <ErrorBoundary>
      <BrowserRouter basename={import.meta.env.BASE_URL.replace(/\/$/, '') || undefined}>
        <AuthProvider>
          <SettingsProvider>
            <ToastProvider>
              <ConfirmProvider>
                <SmoothScrollProvider>
                  <MotionConfig reducedMotion="user">
                    <Routes>
                      <Route path="/" element={<RootRedirect />} />

                      <Route path="/login" element={<LoginPage />} />
                      <Route path="/lupa-password" element={<ForgotPasswordPage />} />
                      <Route path="/reset-password" element={<ResetPasswordPage />} />
                      <Route path="/setup" element={<SetupPage />} />

                      <Route
                        element={
                          <RequireAuth>
                            <AppLayout />
                          </RequireAuth>
                        }
                      >
                        <Route
                          path="/staff"
                          element={
                            <RequireRole role="staff">
                              <StaffDashboardPage />
                            </RequireRole>
                          }
                        />
                        <Route
                          path="/staff/spt"
                          element={
                            <RequireRole role="staff">
                              <CreateLetterPage type="spt" />
                            </RequireRole>
                          }
                        />
                        <Route
                          path="/staff/izin"
                          element={
                            <RequireRole role="staff">
                              <CreateLetterPage type="izin" />
                            </RequireRole>
                          }
                        />
                        <Route
                          path="/staff/riwayat"
                          element={
                            <RequireRole role="staff">
                              <StaffHistoryPage />
                            </RequireRole>
                          }
                        />
                        <Route
                          path="/staff/profil"
                          element={
                            <RequireRole role="staff">
                              <ProfilePage />
                            </RequireRole>
                          }
                        />
                        <Route
                          path="/staff/surat/:id"
                          element={
                            <RequireRole role="staff">
                              <LetterDetailPage />
                            </RequireRole>
                          }
                        />

                        <Route
                          path="/perbekel"
                          element={
                            <RequireRole role="perbekel">
                              <PerbekelDashboardPage />
                            </RequireRole>
                          }
                        />
                        <Route
                          path="/perbekel/surat"
                          element={
                            <RequireRole role="perbekel">
                              <PerbekelLettersPage />
                            </RequireRole>
                          }
                        />
                        <Route
                          path="/perbekel/surat/:id"
                          element={
                            <RequireRole role="perbekel">
                              <LetterDetailPage />
                            </RequireRole>
                          }
                        />
                        <Route
                          path="/perbekel/pegawai"
                          element={
                            <RequireRole role="perbekel">
                              <EmployeesPage />
                            </RequireRole>
                          }
                        />
                        <Route
                          path="/perbekel/template"
                          element={
                            <RequireRole role="perbekel">
                              <TemplatesPage />
                            </RequireRole>
                          }
                        />
                        <Route
                          path="/perbekel/tanda-tangan"
                          element={
                            <RequireRole role="perbekel">
                              <SignaturePage />
                            </RequireRole>
                          }
                        />
                        <Route
                          path="/perbekel/laporan"
                          element={
                            <RequireRole role="perbekel">
                              <ReportsPage />
                            </RequireRole>
                          }
                        />
                        <Route
                          path="/perbekel/aktivitas"
                          element={
                            <RequireRole role="perbekel">
                              <ActivityPage />
                            </RequireRole>
                          }
                        />
                        <Route
                          path="/perbekel/pengaturan"
                          element={
                            <RequireRole role="perbekel">
                              <SettingsPage />
                            </RequireRole>
                          }
                        />
                      </Route>

                      <Route path="*" element={<NotFoundPage />} />
                    </Routes>
                  </MotionConfig>
                </SmoothScrollProvider>
              </ConfirmProvider>
            </ToastProvider>
          </SettingsProvider>
        </AuthProvider>
      </BrowserRouter>
    </ErrorBoundary>
  )
}
