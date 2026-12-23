import type { BasicOk, Conversation, Exercise, LogEntry, Message, Paged, Profile, Session } from './types'

export class ApiClient {
  private getBaseUrl: () => string
  private getToken: () => string | null
  private onUnauthorized: () => void

  constructor(getBaseUrl: () => string, getToken: () => string | null, onUnauthorized: () => void = () => {}) {
    this.getBaseUrl = getBaseUrl
    this.getToken = getToken
    this.onUnauthorized = onUnauthorized
  }

  private async request<T>(method: string, path: string, body?: unknown): Promise<T> {
    const token = this.getToken()
    let response: Response
    try {
      response = await fetch(this.getBaseUrl() + path, {
        method,
        headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
        body: body === undefined ? undefined : JSON.stringify(body),
      })
    } catch {
      throw new Error('Cannot reach the server')
    }
    if (response.status === 204) return undefined as T
    const data = await response.json().catch(() => null)
    if (response.status === 401) {
      this.onUnauthorized()
      throw new Error('unauthorized')
    }
    if (!response.ok) throw new Error(data?.error || `Request failed (${response.status})`)
    return data as T
  }

  health = () => fetch(`${this.getBaseUrl()}/health`).then((r) => r.ok).catch(() => false)
  login = (email: string, password: string) => this.request<Session>('POST', '/auth/login', { email, password })
  signup = (email: string, password: string) => this.request<BasicOk>('POST', '/auth/signup', { email, password })
  googleLogin = (idToken: string) => this.request<Session>('POST', '/auth/google', { idToken })
  forgotPassword = (email: string) => this.request<BasicOk>('POST', '/auth/forgot-password', { email })
  resendConfirmation = (email: string) => this.request<BasicOk>('POST', '/auth/resend-confirmation', { email })
  resetPassword = (token: string, password: string) => this.request<BasicOk>('POST', '/auth/reset-password', { token, password })
  confirmEmail = (token: string) => this.request<BasicOk>('POST', '/auth/confirm-email', { token })
  getExercises = () => this.request<Exercise[]>('GET', '/exercises')
  getLogDates = (exercise: string | undefined, page: number, userId?: string, startDate?: string, endDate?: string, pageSize?: number) => {
    const params = new URLSearchParams({ page: String(page) })
    if (exercise) params.set('exercise', exercise)
    if (userId) params.set('userId', userId)
    if (startDate) params.set('start_date', startDate)
    if (endDate) params.set('end_date', endDate)
    if (pageSize) params.set('pageSize', String(pageSize))
    return this.request<Paged<string>>('GET', `/logs/dates?${params}`)
  }
  getLogs = (params: Record<string, string | undefined>) => {
    const query = new URLSearchParams()
    Object.entries(params).forEach(([key, value]) => value && query.set(key, value))
    return this.request<LogEntry[]>('GET', `/logs${query.size ? `?${query}` : ''}`)
  }
  saveLog = (input: unknown, id?: string) => id ? this.request<LogEntry>('PUT', `/logs/${id}`, input) : this.request<LogEntry>('POST', '/logs', input)
  deleteLog = (id: string) => this.request<void>('DELETE', `/logs/${id}`)
  deleteLogsByDate = (date: string) => this.request<void>('DELETE', `/logs/date/${date}`)
  getFeed = (page: number) => this.request<Paged<LogEntry>>('GET', `/feed?page=${page}`)
  searchUsers = (q: string) => this.request<Array<{ userId: string; username: string; avatarUri: string | null; sport: string }>>('GET', `/users?q=${encodeURIComponent(q)}`)
  getProfile = (userId?: string) => this.request<Profile>('GET', `/users/${userId || 'me'}`)
  getSports = () => this.request<string[]>('GET', '/sports')
  updateProfile = (patch: { username?: string; sport?: string; bioTag?: string, weight?: string, height?: string }) => this.request<Profile>('PATCH', '/users/me', patch)
  setAvatar = async (file: File) => {
    const token = this.getToken()
    let response: Response
    try {
      response = await fetch(this.getBaseUrl() + '/users/me/avatar', {
        method: 'PUT',
        headers: {
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
          ...(file.type ? { 'Content-Type': file.type } : {}),
        },
        body: await file.arrayBuffer(),
      })
    } catch {
      throw new Error('Cannot reach the server')
    }
    const data = await response.json().catch(() => null)
    if (response.status === 401) {
      this.onUnauthorized()
      throw new Error('unauthorized')
    }
    if (!response.ok) throw new Error(data?.error || `Request failed (${response.status})`)
    return data as Profile
  }
  removeAvatar = () => this.request<Profile>('DELETE', '/users/me/avatar')
  toggleFollow = (userId: string) => this.request<{ isFollowing: boolean }>('POST', `/users/${userId}/follow`)
  getConversations = () => this.request<Conversation[]>('GET', '/conversations')
  getMessages = (userId: string) => this.request<Message[]>('GET', `/messages/${userId}`)
  sendMessage = (userId: string, body: string) => this.request<Message>('POST', `/messages/${userId}`, { body })
  createLogWithAi = (text: string) => this.request<{ result: LogEntry[] }>('POST', '/ai-generated', {
    text,
    timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
  })
  getLog = (id: string) => this.request<LogEntry>('GET', `/logs/${id}`)
}
