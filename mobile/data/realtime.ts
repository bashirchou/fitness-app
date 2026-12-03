import { Message } from './types'

export type RealtimeMessage = {
  type: 'message'
  conversationUserId: string
  message: Message
}

export function connectRealtime(apiUrl: string, token: string, onMessage: (event: RealtimeMessage) => void): () => void {
  let socket: WebSocket | undefined
  let stopped = false
  let reconnectTimer: ReturnType<typeof setTimeout> | undefined

  const protocol = apiUrl.startsWith('https') ? 'wss:' : 'ws:'
  const host = apiUrl.replace(/^https?:\/\//, '')
  const socketUrl = `${protocol}//${host}/ws?token=${encodeURIComponent(token)}`

  const connect = () => {
    socket = new WebSocket(socketUrl)
    socket.onmessage = (event) => {
      try {
        const payload = JSON.parse(String(event.data)) as RealtimeMessage
        if (payload.type === 'message') onMessage(payload)
      } catch {
        // Ignore malformed realtime events.
      }
    }
    socket.onclose = () => {
      if (!stopped) reconnectTimer = setTimeout(connect, 1500)
    }
  }

  connect()

  return () => {
    stopped = true
    if (reconnectTimer) clearTimeout(reconnectTimer)
    socket?.close()
  }
}
