import { useEffect, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { useData } from '../data/context'
import { Button, Screen } from '../components/UI'

export function AddLogPage() {
  const { api } = useData()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const [exercise, setExercise] = useState(params.get('exercise') || 'Bench Press')
  const [date, setDate] = useState(params.get('date') || new Date().toISOString().slice(0, 10))
  const [sets, setSets] = useState([{ weight: 135, reps: 5 }])
  const [error, setError] = useState('')
  const [exercises, setExercises] = useState<string[]>([])
  const [exercisesLoading, setExercisesLoading] = useState(true)
  const [exercisesError, setExercisesError] = useState('')
  const [exerciseDropdownOpen, setExerciseDropdownOpen] = useState(false)

  const loadExercises = async () => {
    setExercisesLoading(true)
    setExercisesError('')
    try {
      setExercises(await api.getExercises())
    } catch {
      setExercises([])
      setExercisesError('Could not load exercises')
    } finally {
      setExercisesLoading(false)
    }
  }

  useEffect(() => { void loadExercises() }, [api])
  const save = async (addAnother = false) => {
    const exerciseName = exercise.trim()
    if (!exerciseName) return setError('Choose or enter an exercise')
    setExercise(exerciseName)
    if (sets.some((set) => set.weight <= 0 || set.reps <= 0)) return setError('Weight and reps must be positive')
    try {
      await api.saveLog({ exercise: exerciseName, date, sets, notes: null }, params.get('id') || undefined)
      if (addAnother && !params.get('id')) {
        setSets([{ weight: 135, reps: 5 }])
        setError('')
      } else {
        navigate(-1)
      }
    }
    catch (e) { setError(e instanceof Error ? e.message : 'Could not save log') }
  }

  const exerciseQuery = exercise.trim().toLowerCase()
  const filteredExercises = exercises.filter((item) =>
    !exerciseQuery || item.toLowerCase().includes(exerciseQuery)
  )

  return <Screen title={params.get('id') ? 'Edit Log' : 'Add Log'} back><div className="form-stack">
    <div className="exercise-picker"><label htmlFor="exercise-input">Exercise</label><input id="exercise-input" value={exercise} onChange={(e) => { setExercise(e.target.value); setExerciseDropdownOpen(true) }} onFocus={() => setExerciseDropdownOpen(true)} onBlur={() => window.setTimeout(() => setExerciseDropdownOpen(false), 150)} placeholder="Search or enter exercise" autoComplete="off" />{exerciseDropdownOpen && <div className="exercise-options">{filteredExercises.map((item) => <button type="button" key={item} onMouseDown={(e) => e.preventDefault()} onClick={() => { setExercise(item); setExerciseDropdownOpen(false) }}>{item}</button>)}{exercise.trim() && !exercises.some((item) => item.toLowerCase() === exerciseQuery) && <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => setExerciseDropdownOpen(false)}>Use “{exercise.trim()}”</button>}</div>}</div>
    {exercisesLoading && <p className="exercise-loading"><span className="loading-spinner" />Waking server and loading exercises...</p>}
    {!exercisesLoading && exercisesError && <button type="button" className="exercise-retry" onClick={() => void loadExercises()}>{exercisesError}. Tap to retry.</button>}
    <label>Date<input type="date" value={date} onChange={(e) => setDate(e.target.value)} /></label>
    <h3>Sets</h3>{sets.map((set, i) => <div className="set-editor" key={i}><b>Set {i + 1}</b><input type="number" value={set.weight} onChange={(e) => setSets(sets.map((s, n) => n === i ? { ...s, weight: Number(e.target.value) } : s))} /><span>x</span><input type="number" value={set.reps} onChange={(e) => setSets(sets.map((s, n) => n === i ? { ...s, reps: Number(e.target.value) } : s))} /><button onClick={() => setSets(sets.filter((_, n) => n !== i))}>X</button></div>)}
    <Button variant="dark" onClick={() => setSets([...sets, { weight: sets.at(-1)?.weight || 0, reps: sets.at(-1)?.reps || 0 }])}>+ add set</Button>
    {error && <p className="form-error">{error}</p>}
    <Button variant="light" onClick={() => save(false)}>Save</Button>
    {!params.get('id') && <Button variant="dark" onClick={() => save(true)}>Save &amp; add another exercise</Button>}
  </div></Screen>
}
