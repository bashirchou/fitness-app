import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import './App.css'
import { AuthPage } from './pages/AuthPage'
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
import { useData } from './data/context'

function LoginRoute() {
  const { session } = useData()
  return session ? <Navigate to="/menu" replace /> : <AuthPage />
}

export default function App() {
  const { session } = useData()

  return <BrowserRouter><Routes>
    <Route path="/" element={<Navigate to={session ? '/menu' : '/login'} replace />} />
    <Route path="/login" element={<LoginRoute />} />
    {/* Temporarily hidden: sign-up route
    <Route path="/signup" element={<AuthPage signup />} />
    */}
    <Route path="/menu" element={<MenuPage />} />
    <Route path="/logs" element={<LogsPage />} />
    <Route path="/logs/detail" element={<ExerciseLogsPage />} />
    <Route path="/logs/add" element={<AddLogPage />} />
    <Route path="/calendar" element={<CalendarPage />} />
    <Route path="/profile" element={<ProfilePage />} />
    <Route path="/profile/:userId" element={<ProfilePage />} />
    <Route path="/explore" element={<ExplorePage />} />
    <Route path="/messages" element={<MessagesPage />} />
    <Route path="/chat/:userId" element={<ChatPage />} />
    <Route path="/settings" element={<SettingsPage />} />
  </Routes></BrowserRouter>
}
