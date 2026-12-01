import { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import { useData } from '../data/context'
import type { Message } from '../data/types'
import { Button, Screen } from '../components/UI'

export function ChatPage() {
  const { api } = useData()
  const { userId = '' } = useParams()
  const [messages, setMessages] = useState<Message[]>([])
  const [body, setBody] = useState('')
  useEffect(() => { api.getMessages(userId).then(setMessages).catch(() => setMessages([])) }, [api, userId])
  const send = async () => {
    if (!body.trim()) return
    const message = await api.sendMessage(userId, body.trim())
    setMessages((items) => [...items, message])
    setBody('')
  }

  return <Screen title="Chat" back><div className="chat-list">{messages.map((message) => <div className={`bubble ${message.fromMe ? 'mine' : ''}`} key={message.id}>{message.body}</div>)}</div><div className="chat-input"><input value={body} onChange={(e) => setBody(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && send()} /><Button variant="red" onClick={send}>Send</Button></div></Screen>
}
