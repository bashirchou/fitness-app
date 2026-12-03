export type RealtimeMessage = {
  type: 'message'
  conversationUserId: string
  message: { id: string; fromMe: boolean; body: string; createdAtIso: string }
}

export function connectRealtime(apiUrl: string, token: string, onMessage: (event: RealtimeMessage) => void) {
  const protocol = apiUrl.startsWith('https') ? 'wss:' : 'ws:'
  const socketUrl = `${protocol}//${new URL(apiUrl).host}/ws?token=${encodeURIComponent(token)}`
  let socket: WebSocket
  let reconnectTimer: number | undefined

  const connect = () => {
    socket = new WebSocket(socketUrl)
    socket.onmessage = (event) => {
      try {
        const payload = JSON.parse(event.data) as RealtimeMessage
        if (payload.type === 'message') onMessage(payload)
      } catch {
        // Ignore malformed realtime events.
      }
    }
    socket.onclose = () => {
      reconnectTimer = window.setTimeout(connect, 1500)
    }
  }

  connect()

  return () => {
    if (reconnectTimer) window.clearTimeout(reconnectTimer)
    socket?.close()
  }
}
