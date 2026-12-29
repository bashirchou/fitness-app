import { useNavigate } from 'react-router-dom'
import { Button, Screen } from '../../components/UIComponent/UI'
import { useData } from '../../data/context'
import MENU_ITEMS from './const'
import './style.scss'

export function Menu() {
  const navigate = useNavigate()
  const { logout } = useData()
  const handleNavigation = (item: string) => {
    if (item === 'Logout') {
      logout()
      navigate('/login')
      return
    }
    if (item === 'Create Log with AI') {
      navigate('/logs/add-ai')
      return
    }
    if (item === '1 Rep Max') {
      navigate('/1-rep-max')
      return
    }
    navigate(`/${item.toLowerCase()}`)
  }
  return <Screen title="RivAlly Fitness">
    <nav className="menu-list">{MENU_ITEMS.map((item) =>
      <Button key={item} variant="light" onClick={() => handleNavigation(item)}>{item}</Button>
    )}
    <Button key="Logout" variant="dark" onClick={() => handleNavigation('Logout')}>Logout</Button>
    </nav>
  </Screen>
}
