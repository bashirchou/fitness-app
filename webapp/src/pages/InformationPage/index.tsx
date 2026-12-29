import { useNavigate, useParams } from 'react-router-dom'
import { Button, Screen } from '../../components/UIComponent/UI'
import ENTRIES from './const'
import { AboutMe } from '../AboutMe'
import { AboutApp } from '../AboutApp'
import './style.scss'
import { AboutFeature } from '../AboutFeature'

export function Information() {
  const navigate = useNavigate()
  const { entryId } = useParams()

  if (entryId === 'about-me') {
    return (
        <AboutMe/>
    )
  }
  if(entryId === "about-app") {
    return (
        <AboutApp/>
    )
  }
  if(entryId === "about-features"){
    return (
        <AboutFeature/>
    )
  }
  if (entryId) {
    return <Screen title="Information Not Found" back><p>There is no information entry with that ID.</p></Screen>
  }

  return (
    <Screen title="Information" back>
      <div className="information-list">
        {ENTRIES.map((entry) => (
          <article className="workout-card" key={entry.id}>
            <div className="card-head">
              <b>{entry.title}</b>
              <Button variant="dark" onClick={() => navigate(`/information/${entry.id}`)}>Open</Button>
            </div>
            <div className="information-summary">{entry.summary}</div>
          </article>
        ))}
      </div>
    </Screen>
  )
}
