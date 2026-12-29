import { useMemo, useState } from 'react'
import { Button, Screen } from '../../components/UIComponent/UI'
import './style.scss'

const round = (value: number) => Math.round(value * 10) / 10

export function OneRepMax() {
  const [weight, setWeight] = useState('225')
  const [reps, setReps] = useState('5')
  const [unit, setUnit] = useState<'lb' | 'kg'>('lb')

  const result = useMemo(() => {
    const lifted = Number(weight)
    const repetitions = Number(reps)
    if (!Number.isFinite(lifted) || lifted <= 0 || !Number.isInteger(repetitions) || repetitions < 1 || repetitions > 12) return null

    // Epley is generally reliable for sets of 1–10 repetitions; Brzycki provides a useful second estimate.
    const epley = repetitions === 1 ? lifted : lifted * (1 + repetitions / 30)
    const brzycki = repetitions === 1 ? lifted : lifted * (36 / (37 - repetitions))
    const estimate = repetitions === 1 ? lifted : (epley + brzycki) / 2

    return {
      estimate: round(estimate),
      epley: round(epley),
      brzycki: round(brzycki),
    }
  }, [weight, reps])

  return <Screen title="1 Rep Max" back>
    <section className="one-rm">
      <div className="one-rm-unit" role="group" aria-label="Weight unit">
        <Button variant={unit === 'lb' ? 'red' : 'light'} onClick={() => setUnit('lb')}>lb</Button>
        <Button variant={unit === 'kg' ? 'red' : 'light'} onClick={() => setUnit('kg')}>kg</Button>
      </div>

      <label>
        Weight
        <input type="number" min="1" step="0.5" value={weight} onChange={(event) => setWeight(event.target.value)} />
      </label>

      <label>
        Repetitions
        <input type="number" min="1" max="12" step="1" value={reps} onChange={(event) => setReps(event.target.value)} />
      </label>

      {result ? <>
        <div className="one-rm-result">
          <span>Estimated 1RM</span>
          <strong>{result.estimate} {unit}</strong>
        </div>

        <div className="one-rm-percentages">
          {[95, 90, 85, 80, 75, 70].map((percent) => <div key={percent}>
            <span>{percent}%</span>
            <strong>{round(result.estimate * percent / 100)} {unit}</strong>
          </div>)}
        </div>

        <p className="one-rm-note">Uses the average of Epley and Brzycki estimates. Accuracy is highest with 1–10 reps taken close to failure.</p>
      </> : <p className="one-rm-error">Enter a positive weight and 1–12 reps.</p>}
    </section>
  </Screen>
}
