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

  useEffect(() => { api.getExercises().then(setExercises).catch(() => setExercises(['Bench Press', 'Squat', 'Deadlift'])) }, [api])
  const save = async (addAnother = false) => {
    if (sets.some((set) => set.weight <= 0 || set.reps <= 0)) return setError('Weight and reps must be positive')
    try {
      await api.saveLog({ exercise, date, sets, notes: null }, params.get('id') || undefined)
      if (addAnother && !params.get('id')) {
        setSets([{ weight: 135, reps: 5 }])
        setError('')
      } else {
        navigate(-1)
      }
    }
    catch (e) { setError(e instanceof Error ? e.message : 'Could not save log') }
  }

  return <Screen title={params.get('id') ? 'Edit Log' : 'Add Log'} back><div className="form-stack">
    <label>Exercise<select value={exercise} onChange={(e) => setExercise(e.target.value)}>{exercises.map((item) => <option key={item}>{item}</option>)}</select></label>
    <label>Date<input type="date" value={date} onChange={(e) => setDate(e.target.value)} /></label>
    <h3>Sets</h3>{sets.map((set, i) => <div className="set-editor" key={i}><b>Set {i + 1}</b><input type="number" value={set.weight} onChange={(e) => setSets(sets.map((s, n) => n === i ? { ...s, weight: Number(e.target.value) } : s))} /><span>x</span><input type="number" value={set.reps} onChange={(e) => setSets(sets.map((s, n) => n === i ? { ...s, reps: Number(e.target.value) } : s))} /><button onClick={() => setSets(sets.filter((_, n) => n !== i))}>X</button></div>)}
    <Button variant="dark" onClick={() => setSets([...sets, { weight: sets.at(-1)?.weight || 0, reps: sets.at(-1)?.reps || 0 }])}>+ add set</Button>
    {error && <p className="form-error">{error}</p>}
    <Button variant="light" onClick={() => save(false)}>Save</Button>
    {!params.get('id') && <Button variant="dark" onClick={() => save(true)}>Save &amp; add another exercise</Button>}
  </div></Screen>
}
