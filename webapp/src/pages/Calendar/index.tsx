import './style.scss'
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Screen } from '../../components/UI'

export function Calendar() {
  const navigate = useNavigate()
  const [date, setDate] = useState(new Date())
  const year = date.getFullYear()
  const month = date.getMonth()
  const first = new Date(year, month, 1).getDay()
  const count = new Date(year, month + 1, 0).getDate()
  const monthLabel = new Intl.DateTimeFormat('en-US', { month: 'long', year: 'numeric' }).format(date)

  return <Screen title="Calendar" back><div className="calendar">
    <div className="month-row"><button onClick={() => setDate(new Date(year, month - 1, 1))}>‹</button><h2>{monthLabel}</h2><button onClick={() => setDate(new Date(year, month + 1, 1))}>›</button></div>
    <div className="weekdays">{['SUN','MON','TUE','WED','THU','FRI','SAT'].map((day) => <b key={day}>{day}</b>)}</div>
    <div className="days">{Array.from({ length: first + count }, (_, i) => i < first ? <span key={`empty-${i}`} /> : <button key={i} onClick={() => navigate(`/logs/add?date=${year}-${String(month + 1).padStart(2, '0')}-${String(i - first + 1).padStart(2, '0')}`)}>{i - first + 1}</button>)}</div>
  </div></Screen>
}
