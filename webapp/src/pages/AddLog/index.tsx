import { useEffect, useRef, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { useData } from '../../data/context'
import { Button, Screen } from '../../components/UI'
import { LoadingComponent } from '../../components/LoadingComponent'
import type { ExerciseSet } from './type'
import type { Exercise } from '../../data/types'
import './style.scss'

const createDefaultSet = (): ExerciseSet => ({
  weight: '135',
  reps: '5',
})

export function AddLog() {
  const { api } = useData()
  const navigate = useNavigate()
  const [params] = useSearchParams()

  const [exercise, setExercise] = useState(
    params.get('exercise') || 'Bench Press'
  )
  const [date, setDate] = useState(
    params.get('date') || new Date().toISOString().slice(0, 10)
  )
  const [sets, setSets] = useState<ExerciseSet[]>([createDefaultSet()])
  const [notes, setNotes] = useState('')
  const [loadingLog, setLoadingLog] = useState(Boolean(params.get('id')))
  const [error, setError] = useState('')
  const [exercises, setExercises] = useState<Exercise[]>([])
  const [exercisesLoading, setExercisesLoading] = useState(true)
  const [exercisesError, setExercisesError] = useState('')
  const [exerciseDropdownOpen, setExerciseDropdownOpen] = useState(false)
  const [saving, setSaving] = useState(false)
  const saveLock = useRef(false)
  const [visibility, setVisibility] = useState<'public' | 'followers' | 'private'>('public')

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

  useEffect(() => {
    void loadExercises()
  }, [api])

  useEffect(() => {
    const id = params.get('id')
    if (!id) return

    setLoadingLog(true)
    api.getLog(id)
      .then((log) => {
        setExercise(log.exerciseName)
        setDate(log.dateIso)
        setSets(
          log.sets.map((set) => ({
            weight: String(set.weight),
            reps: String(set.reps),
          }))
        )
        setNotes(log.notes ?? '')
        setVisibility(log.visibility || 'public')
      })
      .catch((e) => {
        setError(e instanceof Error ? e.message : 'Could not load log')
      })
      .finally(() => setLoadingLog(false))
  }, [api, params])

  const updateSet = (index: number, field: keyof ExerciseSet, value: string) => {
    setSets((currentSets) =>
      currentSets.map((set, i) =>
        i === index ? { ...set, [field]: value } : set
      )
    )
  }

  const save = async (addAnother = false) => {
    if (saveLock.current) return

    const exerciseName = exercise.trim()

    if (!exerciseName) {
      setError('Choose or enter an exercise')
      return
    }

    const numericSets = sets.map(({ weight, reps }) => ({
      weight: Number(weight),
      reps: Number(reps),
    }))

    const hasInvalidSet = numericSets.some(
      ({ weight, reps }) =>
        !Number.isFinite(weight) ||
        !Number.isFinite(reps) ||
        weight <= 0 ||
        reps <= 0
    )

    if (hasInvalidSet) {
      setError('Weight and reps must be positive')
      return
    }

    setError('')
    saveLock.current = true
    setSaving(true)

    try {
      await api.saveLog(
        { exercise: exerciseName, date, sets: numericSets, notes: notes.trim() || null, visibility },
        params.get('id') || undefined
      )

      if (addAnother && !params.get('id')) {
        setSets([createDefaultSet()])
        return
      }

      navigate(-1)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not save log')
    } finally {
      saveLock.current = false
      setSaving(false)
    }
  }

  const exerciseQuery = exercise.trim().toLowerCase()
  const filteredExercises = exercises.filter((item) =>
    item.name.toLowerCase().includes(exerciseQuery)
  )

  const addSet = () => {
    const lastSet = sets.at(-1)

    setSets((currentSets) => [
      ...currentSets,
      {
        weight: lastSet?.weight || '',
        reps: lastSet?.reps || '',
      },
    ])
  }

  const removeSet = (index: number) => {
    setSets((currentSets) => currentSets.filter((_, i) => i !== index))
  }

  if (loadingLog) {
    return (
      <Screen title="Edit Log" back>
        <LoadingComponent message="Loading log..." />
      </Screen>
    )
  }

  return (
    <Screen title={params.get('id') ? 'Edit Log' : 'Add Log'} back>
      <div className="form-stack">
        <div className="exercise-picker">
          <label htmlFor="exercise-input">Exercise</label>
          <input
            id="exercise-input"
            value={exercise}
            onChange={(e) => {
              setExercise(e.target.value)
              setExerciseDropdownOpen(true)
            }}
            onFocus={() => setExerciseDropdownOpen(true)}
            onBlur={() =>
              window.setTimeout(() => setExerciseDropdownOpen(false), 150)
            }
            placeholder="Search or enter exercise"
            autoComplete="off"
          />

          {exerciseDropdownOpen && (
            <div className="exercise-options">
              {filteredExercises.map((item) => (
                <button
                  type="button"
                  key={item.name}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => {
                    setExercise(item.name)
                    setExerciseDropdownOpen(false)
                  }}
                >
                  {item.name}
                </button>
              ))}

              {exercise.trim() &&
                !exercises.some(
                  (item) => item.name.toLowerCase() === exerciseQuery
                ) && (
                  <button
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => setExerciseDropdownOpen(false)}
                  >
                    Use “{exercise.trim()}”
                  </button>
                )}
            </div>
          )}
        </div>

        {exercisesLoading && (
          <LoadingComponent message="Waking server and loading exercises..." />
        )}

        {!exercisesLoading && exercisesError && (
          <button
            type="button"
            className="exercise-retry"
            onClick={() => void loadExercises()}
          >
            {exercisesError}. Tap to retry.
          </button>
        )}

        <label>
          Date
          <input
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
          />
        </label>

        <label>
          Notes
          <textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Notes (optional)"
            maxLength={500}
          />
        </label>

        <label>
          Visibility
          <select value={visibility} onChange={(e) => setVisibility(e.target.value as 'public' | 'followers' | 'private')}>
            <option value="public">Public</option>
            <option value="followers">Followers</option>
            <option value="private">Private</option>
          </select>
        </label>

        <h3>Sets</h3>

        {sets.map((set, index) => (
          <div className="set-editor" key={index}>
            <b>Set {index + 1}</b>

            <input
              type="text"
              inputMode="decimal"
              pattern="[0-9]*([.][0-9]+)?"
              value={set.weight}
              onChange={(e) => updateSet(index, 'weight', e.target.value)}
            />

            <span>x</span>

            <input
              type="text"
              inputMode="numeric"
              pattern="[0-9]*"
              value={set.reps}
              onChange={(e) => updateSet(index, 'reps', e.target.value)}
            />

            <button type="button" onClick={() => removeSet(index)}>
              X
            </button>
          </div>
        ))}

        <Button variant="dark" onClick={addSet}>
          add set
        </Button>

        {error && <p className="form-error">{error}</p>}

        <Button variant="light" disabled={saving} onClick={() => void save()}>
          {saving ? 'Saving...' : 'Save'}
        </Button>

        {!params.get('id') && (
          <Button variant="dark" disabled={saving} onClick={() => void save(true)}>
            {saving ? 'Saving...' : 'Save & add another exercise'}
          </Button>
        )}
      </div>
    </Screen>
  )
}
