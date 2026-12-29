import './style.scss'
import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useData } from '../../data/context'
import type { LogEntry } from '../../data/types'
import { Avatar, Button, formatDate, Screen } from '../../components/UIComponent/UI'
import { LoadingComponent } from '../../components/LoadingComponent'

type UserSummary = { userId: string; username: string; avatarUri: string | null; sport: string }

export function Explore() {
  const { api } = useData()
  const navigate = useNavigate()
  const [tab, setTab] = useState<'feed' | 'users'>('feed')
  const [search, setSearch] = useState('')
  const [feed, setFeed] = useState<LogEntry[]>([])
  const [users, setUsers] = useState<UserSummary[]>([])
  const [feedLoading, setFeedLoading] = useState(true)
  const [usersLoading, setUsersLoading] = useState(true)

  useEffect(() => {
    setFeedLoading(true)
    api.getFeed(1)
      .then((r) => setFeed(r.items))
      .catch(() => setFeed([]))
      .finally(() => setFeedLoading(false))
  }, [api])

  useEffect(() => {
    setUsersLoading(true)
    api.searchUsers(search)
      .then(setUsers)
      .catch(() => setUsers([]))
      .finally(() => setUsersLoading(false))
  }, [api, search])

  return (
    <Screen title="Explore" back>
      <div className="tabs">
        <button className={tab === 'feed' ? 'active' : ''} onClick={() => setTab('feed')}>FEED</button>
        <button className={tab === 'users' ? 'active' : ''} onClick={() => setTab('users')}>USERS</button>
      </div>
      {tab === 'feed' ? (
        feedLoading ? <LoadingComponent /> : <div className="feed-list">
          {feed.map((log) => (
            <article className="feed-card" key={log.id}>
              <Avatar uri={null} size={56} />
              <div>
                <b>{log.username}</b>
                <p>{formatDate(log.dateIso)}</p>
                <strong>{log.exerciseName}</strong>
                <span>{log.sets[0] && `${log.sets[0].weight} x ${log.sets[0].reps}`}</span>
              </div>
              <Button variant="dark" onClick={() => navigate(`/profile/${log.userId}`)}>profile</Button>
            </article>
          ))}
        </div>
      ) : (
        <div>
          <input className="search" placeholder="Search lifters" value={search} onChange={(e) => setSearch(e.target.value)} />
          {usersLoading ? <LoadingComponent /> : <div className="feed-list">
            {users.map((user) => (
              <article className="feed-card" key={user.userId}>
                <Avatar uri={user.avatarUri} size={56} />
                <div>
                  <b>{user.username}</b>
                  <p>{user.sport}</p>
                </div>
                <Button variant="dark" onClick={() => navigate(`/profile/${user.userId}`)}>profile</Button>
              </article>
            ))}
          </div>}
        </div>
      )}
    </Screen>
  )
}
