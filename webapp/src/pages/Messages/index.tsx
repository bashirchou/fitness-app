import './style.scss'
import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useData } from '../../data/context'
import type { Conversation } from '../../data/types'
import { Avatar, Screen } from '../../components/UIComponent/UI'
import { LoadingComponent } from '../../components/LoadingComponent'
import { AddButton } from '../../components/AddButtonComponent'

export function Messages() {
  const { api } = useData()
  const navigate = useNavigate()
  const [conversations, setConversations] = useState<Conversation[]>([])
  const [loading, setLoading] = useState(true)
  useEffect(() => {
    setLoading(true)
    api.getConversations()
      .then(setConversations)
      .catch(() => setConversations([]))
      .finally(() => setLoading(false))
  }, [api])

  return (
    <Screen
      title="Messages"
      back
      action={
        <AddButton variant="dark" onClick={() => navigate('/explore')}/>
      }
    >
      {loading ? (
        <LoadingComponent />
      ) : conversations.length ? (
        <div className="conversation-list">
          {conversations.map((item) => (
            <button
              className="conversation"
              key={item.userId}
              onClick={() => navigate(`/chat/${item.userId}`)}
            >
              <Avatar uri={item.avatarUri} size={56} />
              <div>
                <b>{item.username}</b>
                <p>{item.lastMessage}</p>
              </div>
              {item.unread > 0 && (
                <span className="unread">{item.unread}</span>
              )}
            </button>
          ))}
        </div>
      ) : (
        <p className="empty">No conversations yet.</p>
      )}
    </Screen>
  )
}
