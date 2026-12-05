import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { useData } from '../data/context'
import type { Profile } from '../data/types'
import { Avatar, Button, formatDate, Screen } from '../components/UI'

const USERNAME_RE = /^[A-Za-z0-9_]{2,24}$/

export function ProfilePage() {
  const { api } = useData()
  const params = useParams()
  const navigate = useNavigate()
  const [profile, setProfile] = useState<Profile | null>(null)
  const [editingUsername, setEditingUsername] = useState(false)
  const [usernameInput, setUsernameInput] = useState('')
  const [usernameError, setUsernameError] = useState<string | null>(null)
  const [savingUsername, setSavingUsername] = useState(false)
  useEffect(() => { api.getProfile(params.userId).then(setProfile).catch(() => setProfile(null)) }, [api, params.userId])
  useEffect(() => {
    if (profile?.isMe) setUsernameInput(profile.username)
  }, [profile?.isMe, profile?.username])
  if (!profile) return <Screen title="Profile" back><p className="empty">Loading...</p></Screen>

  const saveUsername = async () => {
    if (!profile || !profile.isMe) return
    const next = usernameInput.trim()
    if (!USERNAME_RE.test(next)) {
      setUsernameError('Username must be 2 to 24 letters, numbers or underscores')
      return
    }
    if (next === profile.username) {
      setEditingUsername(false)
      setUsernameError(null)
      return
    }

    setSavingUsername(true)
    setUsernameError(null)
    try {
      const updated = await api.updateProfile({ username: next })
      setProfile(updated)
      setEditingUsername(false)
    } catch (err) {
      setUsernameError((err as Error).message)
    } finally {
      setSavingUsername(false)
    }
  }

  return <Screen title="Profile" back><section className="profile">
    <Avatar uri={profile.avatarUri} size={112} /><h2>{profile.username}</h2>
    <div className="profile-actions">{profile.isMe ? <><Button variant="light" onClick={() => navigate('/messages')}>Messages</Button><Button variant="light" onClick={() => setEditingUsername((open) => !open)}>{editingUsername ? 'Cancel' : 'Edit username'}</Button><Button variant="light" onClick={() => navigate('/settings')}>Settings</Button></> : <><Button variant="light" onClick={async () => setProfile(await api.toggleFollow(profile.userId).then((r) => ({ ...profile, ...r })))}>{profile.isFollowing ? 'Unfollow' : 'Follow'}</Button><Button variant="light" onClick={() => navigate(`/chat/${profile.userId}`)}>Message</Button></>}</div>
    {profile.isMe && editingUsername ? (
      <div className="card" style={{ marginBottom: 16 }}>
        <label style={{ display: 'block', marginBottom: 8 }}>
          Username
          <input
            className="field"
            value={usernameInput}
            onChange={(e) => setUsernameInput(e.target.value)}
            maxLength={24}
            autoComplete="off"
          />
        </label>
        {usernameError ? <p className="error" style={{ marginTop: 0 }}>{usernameError}</p> : null}
        <Button variant="red" onClick={saveUsername}>{savingUsername ? 'Saving...' : 'Save username'}</Button>
      </div>
    ) : null}
    <dl className="profile-info"><div><dt>User</dt><dd>{profile.bioTag}</dd></div><div><dt>Sport</dt><dd>{profile.sport}</dd></div><div><dt>Join date</dt><dd>{formatDate(profile.joinDateIso)}</dd></div></dl>
    <div className="pr-grid"><button onClick={() => navigate(`/logs/detail?exercise=Bench%20Press&userId=${profile.userId}`)}><span>Bench</span><strong>{profile.prs.bench}</strong></button><button onClick={() => navigate(`/logs/detail?exercise=Squat&userId=${profile.userId}`)}><span>Squat</span><strong>{profile.prs.squat}</strong></button><button onClick={() => navigate(`/logs/detail?exercise=Deadlift&userId=${profile.userId}`)}><span>Deadlift</span><strong>{profile.prs.deadlift}</strong></button></div>
  </section></Screen>
}
