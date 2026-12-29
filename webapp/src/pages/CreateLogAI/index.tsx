import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Button, Screen } from '../../components/UIComponent/UI'
import { useData } from '../../data/context'
import './style.scss'

const MAX_PROMPT_LENGTH = 500

export function CreateLogAI() {
  const { api, notify } = useData()
  const navigate = useNavigate()
  const [action, setAction] = useState('Add Workout Log')
  const [prompt, setPrompt] = useState('')
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const submit = async () => {
    const text = prompt.trim()
    if (!text) {
      setError('Describe the workout you want to log')
      return
    }

    setError('')
    setSubmitting(true)
    try {
      await api.createLogWithAi(text)
      notify('Workout log created')
      navigate('/logs')
    } catch (e) {
      const message = e instanceof Error ? e.message : 'Could not create workout log'
      setError(message)
      notify(message, 'error')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Screen title="Create Log with AI" back>
      <div className="ai-log-form">
        <label htmlFor="ai-log-action">Action</label>
        <select
          id="ai-log-action"
          value={action}
          onChange={(event) => setAction(event.target.value)}
        >
          <option>Add Workout Log</option>
        </select>

        <label htmlFor="ai-log-prompt">Describe your workout</label>
        <textarea
          id="ai-log-prompt"
          value={prompt}
          maxLength={MAX_PROMPT_LENGTH}
          onChange={(event) => setPrompt(event.target.value)}
          placeholder="Example: I did 3 sets of bench press at 135 lbs for 5 reps yesterday"
          rows={7}
        />

        <div className="ai-log-count" aria-live="polite">
          {prompt.length}/{MAX_PROMPT_LENGTH}
        </div>
        {error && <p className="form-error">{error}</p>}
        <Button
          variant="red"
          type="button"
          onClick={submit}
          disabled={submitting}
        >
          {submitting ? 'Creating...' : 'Create Log'}
        </Button>
      </div>
    </Screen>
  )
}
