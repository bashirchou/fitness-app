import './style.scss'
import { useEffect, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { useData } from '../../data/context'
import type { LogEntry } from '../../data/types'
import { Button, formatDate, Screen } from '../../components/UIComponent/UI'
import { LoadingComponent } from '../../components/LoadingComponent'
import trashIcon from '../../assets/trash-icon.svg'
import editIcon from '../../assets/edit-icon.png'
import { AddButton } from '../../components/AddButtonComponent'

export function ExerciseLogs() {
  const { api, session, notify } = useData()
  const [search] = useSearchParams()
  const navigate = useNavigate()
  const [logs, setLogs] = useState<LogEntry[]>([])
  const [deleting, setDeleting] = useState(false)
  const [deletingLogId, setDeletingLogId] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const exercise = search.get('exercise') || undefined
  const date = search.get('date') || undefined
  const viewedUserId = search.get('userId') || undefined
  useEffect(() => {
    setLoading(true)
    api.getLogs({ userId: viewedUserId, exercise, date })
      .then(setLogs)
      .catch(() => setLogs([]))
      .finally(() => setLoading(false))
  }, [api, viewedUserId, exercise, date])

  const title = date ? formatDate(date) : exercise ? `${exercise} Logs` : 'Logs'
  const isOwnPage = !viewedUserId || viewedUserId === 'me'

  const deleteDate = async () => {
    if (!date || deleting) return
    if (!window.confirm(`Delete every exercise log for ${formatDate(date)}?`)) return
    setDeleting(true)
    try {
      await api.deleteLogsByDate(date)
      notify('Logs deleted')
      navigate('/logs')
    } catch (err) {
      notify((err as Error).message, 'error')
    } finally {
      setDeleting(false)
    }
  }

  const deleteLog = async (log: LogEntry) => {
    if (deletingLogId) return
    if (!window.confirm(`Delete ${log.exerciseName} log for ${formatDate(log.dateIso)}?`)) return
    setDeletingLogId(log.id)
    try {
      await api.deleteLog(log.id)
      setLogs((current) => current.filter((item) => item.id !== log.id))
      notify('Log deleted')
    } catch (err) {
      notify((err as Error).message, 'error')
    } finally {
      setDeletingLogId(null)
    }
  }

  return <Screen
    title={title}
    back
    action={isOwnPage && date ? <div className="detail-actions">
      <AddButton onClick={() => navigate(`/logs/add?date=${date}`)} />
      <Button variant="red" aria-label={deleting ? 'Deleting day' : 'Delete day'} disabled={deleting} onClick={deleteDate}>{deleting ? 'Deleting...' : <img src={trashIcon} alt="Delete" />}</Button>
    </div> : undefined}
  >
    {loading ? <LoadingComponent /> : logs.length ? <div className="workout-list">
      {logs.map((log) => <article className="workout-card" key={log.id}>
        <div className="card-head">
          <b>{log.exerciseName}</b>
          {log.userId === session?.user.id && <div className="card-actions">
            <Button variant="dark" aria-label={`Edit ${log.exerciseName} log`} onClick={() => navigate(`/logs/add?id=${log.id}&exercise=${encodeURIComponent(log.exerciseName)}&date=${log.dateIso}`)}><img src={editIcon}/></Button>
            <Button variant="red" aria-label={`Delete ${log.exerciseName} log`} disabled={deletingLogId === log.id} onClick={() => deleteLog(log)}>
              {deletingLogId === log.id ? 'Deleting...' : <img src={trashIcon} alt="Delete" />}
            </Button>
          </div>}
        </div>
        {log.sets.map((set) => <div className="set-row" key={set.setNumber}><b>Set {set.setNumber}</b><span>{set.weight} x {set.reps}</span></div>)}
      </article>)}
    </div> : <p className="empty">No logged workouts found.</p>}
  </Screen>
}
