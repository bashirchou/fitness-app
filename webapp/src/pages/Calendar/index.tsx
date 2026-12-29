import './style.scss'
import { useEffect, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { Screen } from '../../components/UIComponent/UI'
import { useData } from '../../data/context'

export function Calendar() {
  const navigate = useNavigate()
  const [search] = useSearchParams()
  const exercise = search.get('exercise') || undefined
  const { api } = useData()
  const [date, setDate] = useState(new Date())
  const [loggedDates, setLoggedDates] = useState<Set<string>>(new Set())

  const year = date.getFullYear()
  const month = date.getMonth()
  const first = new Date(year, month, 1).getDay()
  const count = new Date(year, month + 1, 0).getDate()

  const monthLabel = new Intl.DateTimeFormat('en-US', {
    month: 'long',
    year: 'numeric',
  }).format(date)

  useEffect(() => {
    let cancelled = false
    const startDate = `${year}-${String(month + 1).padStart(2, '0')}-01`
    const nextMonth = new Date(year, month + 1, 1)
    const endDate = `${nextMonth.getFullYear()}-${String(nextMonth.getMonth() + 1).padStart(2, '0')}-01`

    api.getLogDates(exercise, 1, undefined, startDate, endDate, 50)
      .then((result) => {
        if (!cancelled) setLoggedDates(new Set(result.items))
      })
      .catch(() => {
        if (!cancelled) setLoggedDates(new Set())
      })

    return () => { cancelled = true }
  }, [api, year, month, exercise])

  return (
    <Screen title="Calendar" back>
      <div className="calendar">
        <div className="month-row">
          <button onClick={() => setDate(new Date(year, month - 1, 1))}>‹</button>
          <h2>{monthLabel}</h2>
          <button onClick={() => setDate(new Date(year, month + 1, 1))}>›</button>
        </div>

        <div className="weekdays">
          {['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'].map((day) => (
            <b key={day}>{day}</b>
          ))}
        </div>

        <div className="days">
          {Array.from({ length: first + count }, (_, i) => {
            if (i < first) return <span key={`empty-${i}`} />

            const day = i - first + 1
            const dateIso = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`

            return (
              <button
                key={dateIso}
                className={loggedDates.has(dateIso) ? 'has-workout' : ''}
                onClick={() => {
                  const params = new URLSearchParams()
                  if (exercise) params.set('exercise', exercise)
                  params.set('date', dateIso)
                  navigate(`/logs/detail?${params.toString()}`)
                }}
              >
                {day}
              </button>
            )
          })}
        </div>
      </div>
    </Screen>
  )
}
