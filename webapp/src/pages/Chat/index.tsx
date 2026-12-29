import './style.scss'
import { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import { useData } from '../../data/context'
import { connectRealtime } from '../../data/realtime'
import type { Message } from '../../data/types'
import { Button, Screen } from '../../components/UIComponent/UI'
import { LoadingComponent } from '../../components/LoadingComponent'

export function Chat() {
  const { api, apiUrl, session, notify } = useData()
  const { userId = '' } = useParams()
  const [messages, setMessages] = useState<Message[]>([])
  const [body, setBody] = useState('')
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    setLoading(true)
    api.getMessages(userId)
      .then(setMessages)
      .catch(() => setMessages([]))
      .finally(() => setLoading(false))
  }, [api, userId])

  useEffect(() => {
    if (!session?.token) return
    return connectRealtime(apiUrl, session.token, (event) => {
      if (event.conversationUserId !== userId) return
      setMessages((items) => items.some((item) => item.id === event.message.id)
        ? items
        : [...items, event.message])
    })
  }, [apiUrl, session?.token, userId])

  const send = async () => {
    if (!body.trim()) return
    try {
      const message = await api.sendMessage(userId, body.trim())
      setMessages((items) => items.some((item) => item.id === message.id)
        ? items
        : [...items, message])
      setBody('')
      notify('Message sent')
    } catch (err) {
      notify((err as Error).message, 'error')
    }
  }

  return <Screen title="Chat" back>
    {loading ? <LoadingComponent /> : <><div className="chat-list">{messages.map((message) => <div className={`bubble ${message.fromMe ? 'mine' : ''}`} key={message.id}>{message.body}</div>)}</div><div className="chat-input"><input value={body} onChange={(e) => setBody(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && send()} /><Button variant="red" onClick={send}>Send</Button></div></>}
  </Screen>
}
