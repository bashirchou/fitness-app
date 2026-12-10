import { useNavigate } from 'react-router-dom'
import { Button, Screen } from '../../components/UI'
import { useData } from '../../data/context'
import MENU_ITEMS from './const'
import './styles.scss'

export function MenuPage() {
  const navigate = useNavigate()
  const { logout } = useData()
  const handleNavigation = (item: string) => {
    if (item === 'Logout') {
      logout()
      navigate('/login')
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
