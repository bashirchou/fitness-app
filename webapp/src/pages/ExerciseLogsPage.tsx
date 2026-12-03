import { useEffect, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { useData } from '../data/context'
import type { LogEntry } from '../data/types'
import { Button, formatDate, Screen } from '../components/UI'

export function ExerciseLogsPage() {
  const { api, session } = useData()
  const [search] = useSearchParams()
  const navigate = useNavigate()
  const [logs, setLogs] = useState<LogEntry[]>([])
  const exercise = search.get('exercise') || undefined
  const date = search.get('date') || undefined
  const viewedUserId = search.get('userId') || undefined
  useEffect(() => { api.getLogs({ userId: viewedUserId, exercise, date }).then(setLogs).catch(() => setLogs([])) }, [api, viewedUserId, exercise, date])

  const title = date ? formatDate(date) : exercise ? `${exercise} Logs` : 'Logs'
  const isOwnPage = !viewedUserId || viewedUserId === 'me'

  return <Screen
    title={title}
    back
    action={isOwnPage && date ? <Button variant="dark" onClick={() => navigate(`/logs/add?date=${date}`)}>+ new</Button> : undefined}
  >
    <div className="workout-list">
      {logs.map((log) => <article className="workout-card" key={log.id}>
        <div className="card-head">
          <b>{log.exerciseName}</b>
          {log.userId === session?.user.id && <Button variant="dark" onClick={() => navigate(`/logs/add?id=${log.id}&exercise=${encodeURIComponent(log.exerciseName)}&date=${log.dateIso}`)}>EDIT</Button>}
        </div>
        {log.sets.map((set) => <div className="set-row" key={set.setNumber}><b>Set {set.setNumber}</b><span>{set.weight} x {set.reps}</span></div>)}
      </article>)}
    </div>
  </Screen>
}
