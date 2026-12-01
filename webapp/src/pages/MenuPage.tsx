import { useNavigate } from 'react-router-dom'
import { Button, Screen } from '../components/UI'

export function MenuPage() {
  const navigate = useNavigate()
  return <Screen title="Fitness App"><nav className="menu-list">{['Logs', 'Calendar', 'Explore', 'Profile', 'Messages'].map((item) =>
    <Button key={item} variant="light" onClick={() => navigate(`/${item.toLowerCase()}`)}>{item}</Button>
  )}</nav></Screen>
}
