import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useData } from '../data/context'
import type { Conversation } from '../data/types'
import { Avatar, Button, Screen } from '../components/UI'

export function MessagesPage() {
  const { api } = useData()
  const navigate = useNavigate()
  const [conversations, setConversations] = useState<Conversation[]>([])
  useEffect(() => { api.getConversations().then(setConversations).catch(() => setConversations([])) }, [api])

  return <Screen title="Messages" back action={<Button variant="dark" onClick={() => navigate('/explore')}>+ new</Button>}><div className="conversation-list">{conversations.map((item) => <button className="conversation" key={item.userId} onClick={() => navigate(`/chat/${item.userId}`)}><Avatar uri={item.avatarUri} size={56} /><div><b>{item.username}</b><p>{item.lastMessage}</p></div>{item.unread > 0 && <span className="unread">{item.unread}</span>}</button>)}</div></Screen>
}
