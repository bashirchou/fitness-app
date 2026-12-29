import './style.scss'
import { useEffect, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { CalendarDays, ChevronLeft, ChevronRight } from 'lucide-react'
import { useData } from '../../data/context'
import { Button, formatDate, Screen } from '../../components/UIComponent/UI'
import { LoadingComponent } from '../../components/LoadingComponent'
import { AddButton } from '../../components/AddButtonComponent'
import openIcon from '../../assets/open-icon.png'

export function Logs() {
  const { api } = useData()
  const navigate = useNavigate()
  const [search, setSearch] = useSearchParams()
  const [exercise, setExercise] = useState<string | undefined>(search.get('exercise') || undefined)
  const [page, setPage] = useState(1)
  const [dates, setDates] = useState({ items: [] as string[], page: 1, pageCount: 1 })
  const [loading, setLoading] = useState(true)
  useEffect(() => {
    setLoading(true)
    api.getLogDates(exercise, page)
      .then(setDates)
      .catch(() => setDates({ items: [], page: 1, pageCount: 1 }))
      .finally(() => setLoading(false))
  }, [api, exercise, page])
  useEffect(() => {
    setExercise(search.get('exercise') || undefined)
  }, [search])
  const selectExercise = (value: string | undefined) => {
    setExercise(value)
    setPage(1)

    const params = new URLSearchParams(search)
    if (value) params.set('exercise', value)
    else params.delete('exercise')
    setSearch(params)
  }
  const filters = [['ALL', undefined], ['BENCH', 'Bench Press'], ['SQUAT', 'Squat'], ['DEADLIFT', 'Deadlift']] as const

return <Screen title="Logs" back action={
    <AddButton onClick={() => navigate('/logs/add')}/>}>
    <div className="filter-row">{filters.map(([label, value]) => <button key={label} className={`chip ${exercise === value ? 'selected' : ''}`} onClick={() => selectExercise(value)}>{label}</button>)}</div>
    <p className="caption">showing: {exercise || 'all'}</p>
    {loading ? 
    <LoadingComponent /> : 
      <>
        <div className="log-list">{dates.items.map((date) => 
          <div className="log-row" key={date}><span>{formatDate(date)}</span>
            <Button variant="ghost" onClick={() => navigate(`/logs/detail?${exercise ? `exercise=${encodeURIComponent(exercise)}&` : ''}date=${encodeURIComponent(date)}`)}><img src={openIcon} alt="open" />
            </Button>
          </div>)}
        </div>
        {!dates.items.length && <p className="empty">No logged workouts yet.</p>}
      </>}
    <div className="bottom-controls">
      <Button variant="dark" aria-label="Calendar" onClick={() => navigate(`/calendar${exercise ? `?exercise=${encodeURIComponent(exercise)}` : ''}`)}><CalendarDays /></Button>
      <span>{dates.page} / {dates.pageCount}</span>
      <div>
        <Button variant="dark" disabled={page <= 1} onClick={() => setPage(page - 1)}><ChevronLeft /></Button>
        <Button variant="dark" disabled={page >= dates.pageCount} onClick={() => setPage(page + 1)}><ChevronRight /></Button>
      </div>
    </div>
  </Screen>
}
