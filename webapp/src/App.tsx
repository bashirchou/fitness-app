import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import './App.css'
import { AuthPage } from './pages/AuthPage'
import { ForgotPasswordPage } from './pages/ForgotPasswordPage'
import { ConfirmEmailPage } from './pages/ConfirmEmailPage'
import { ResetPasswordPage } from './pages/ResetPasswordPage'
import { MenuPage } from './pages/MenuPage'
import { LogsPage } from './pages/LogsPage'
import { ExerciseLogsPage } from './pages/ExerciseLogsPage'
import { AddLogPage } from './pages/AddLogPage'
import { ProfilePage } from './pages/ProfilePage'
import { ExplorePage } from './pages/ExplorePage'
import { MessagesPage } from './pages/MessagesPage'
import { ChatPage } from './pages/ChatPage'
import { CalendarPage } from './pages/CalendarPage'
import { SettingsPage } from './pages/SettingsPage'
import { InformationPage } from './pages/InformationPage'
import { useData } from './data/context'

function LoginRoute() {
  const { session } = useData()
  return session ? <Navigate to="/" replace /> : <AuthPage />
}

function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { session } = useData()
  console.log("lolz protected route")
  return session ? children : <Navigate to="/login" replace />
}

export default function App() {
  const { session } = useData()

  return <BrowserRouter><Routes>
    <Route path="/" element={session ? <ProtectedRoute><MenuPage /></ProtectedRoute> : <Navigate to="/login" replace />} />
    <Route path="/login" element={<LoginRoute />} />
    <Route path="/signup" element={<AuthPage signup />} />
    <Route path="/information" element={<InformationPage/>} />
    <Route path="/information/:entryId" element={<InformationPage/>} />
    <Route path="/forgot-password" element={<ForgotPasswordPage />} />
    <Route path="/confirm-email" element={<ConfirmEmailPage />} />
    <Route path="/reset-password" element={<ResetPasswordPage />} />
    <Route path="/logs" element={<ProtectedRoute><LogsPage /></ProtectedRoute>} />
    <Route path="/logs/detail" element={<ProtectedRoute><ExerciseLogsPage /></ProtectedRoute>} />
    <Route path="/logs/add" element={<ProtectedRoute><AddLogPage /></ProtectedRoute>} />
    <Route path="/calendar" element={<ProtectedRoute><CalendarPage /></ProtectedRoute>} />
    <Route path="/profile" element={<ProtectedRoute><ProfilePage /></ProtectedRoute>} />
    <Route path="/profile/:userId" element={<ProtectedRoute><ProfilePage /></ProtectedRoute>} />
    <Route path="/explore" element={<ProtectedRoute><ExplorePage /></ProtectedRoute>} />
    <Route path="/messages" element={<ProtectedRoute><MessagesPage /></ProtectedRoute>} />
    <Route path="/chat/:userId" element={<ProtectedRoute><ChatPage /></ProtectedRoute>} />
    <Route path="/settings" element={<ProtectedRoute><SettingsPage /></ProtectedRoute>} />
    <Route path="*"  element={session ? <ProtectedRoute><MenuPage /></ProtectedRoute> : <Navigate to="/login" replace />} />
  </Routes></BrowserRouter>
}
