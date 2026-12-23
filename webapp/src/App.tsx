import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import './App.css'
import { Auth } from './pages/Auth'
import { ForgotPassword } from './pages/ForgotPassword'
import { ConfirmEmail } from './pages/ConfirmEmail'
import { ResetPassword } from './pages/ResetPassword'
import { Menu } from './pages/MenuPage'
import { Logs } from './pages/Logs'
import { ExerciseLogs } from './pages/ExerciseLogs'
import { AddLog } from './pages/AddLog'
import { CreateLogAI } from './pages/CreateLogAI'
import { Profile } from './pages/Profile'
import { Explore } from './pages/Explore'
import { Messages } from './pages/Messages'
import { Chat } from './pages/Chat'
import { Calendar } from './pages/Calendar'
import { Settings } from './pages/Settings'
import { Information } from './pages/InformationPage'
import { OneRepMax } from './pages/OneRepMax'
import { useData } from './data/context'

function LoginRoute() {
  const { session } = useData()
  return session ? <Navigate to="/" replace /> : <Auth />
}

function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { session } = useData()
  return session ? children : <Navigate to="/login" replace />
}

export default function App() {
  const { session } = useData()

  return <BrowserRouter><Routes>
    <Route path="/" element={session ? <ProtectedRoute><Menu /></ProtectedRoute> : <Navigate to="/login" replace />} />
    <Route path="/login" element={<LoginRoute />} />
    <Route path="/signup" element={<Auth signup />} />
    <Route path="/information" element={<Information/>} />
    <Route path="/information/:entryId" element={<Information/>} />
    <Route path="/forgot-password" element={<ForgotPassword />} />
    <Route path="/confirm-email" element={<ConfirmEmail/>} />
    <Route path="/reset-password" element={<ResetPassword />} />
    <Route path="/logs" element={<ProtectedRoute><Logs /></ProtectedRoute>} />
    <Route path="/logs/detail" element={<ProtectedRoute><ExerciseLogs/></ProtectedRoute>} />
    <Route path="/logs/add" element={<ProtectedRoute><AddLog /></ProtectedRoute>} />
    <Route path="/logs/add-ai" element={<ProtectedRoute><CreateLogAI /></ProtectedRoute>} />
    <Route path="/calendar" element={<ProtectedRoute><Calendar /></ProtectedRoute>} />
    <Route path="/profile" element={<ProtectedRoute><Profile /></ProtectedRoute>} />
    <Route path="/profile/:userId" element={<ProtectedRoute><Profile /></ProtectedRoute>} />
    <Route path="/explore" element={<ProtectedRoute><Explore /></ProtectedRoute>} />
    <Route path="/messages" element={<ProtectedRoute><Messages /></ProtectedRoute>} />
    <Route path="/chat/:userId" element={<ProtectedRoute><Chat /></ProtectedRoute>} />
    <Route path="/settings" element={<ProtectedRoute><Settings /></ProtectedRoute>} />
    <Route path="/1-rep-max" element={<ProtectedRoute><OneRepMax /></ProtectedRoute>} />
    <Route path="*"  element={session ? <ProtectedRoute><Menu /></ProtectedRoute> : <Navigate to="/login" replace />} />
  </Routes></BrowserRouter>
}
