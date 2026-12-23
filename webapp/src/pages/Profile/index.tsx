import './style.scss'
import { useEffect, useRef, useState } from 'react'
import { Camera } from 'lucide-react'
import { useNavigate, useParams } from 'react-router-dom'
import { useData } from '../../data/context'
import type { Profile } from '../../data/types'
import { Avatar, Button, formatDate, Screen } from '../../components/UI'
import { LoadingComponent } from '../../components/LoadingComponent'

const USERNAME_RE = /^[A-Za-z0-9_]{2,24}$/

export function Profile() {
  const { api, updateSessionUser } = useData()
  const params = useParams()
  const navigate = useNavigate()
  const [profile, setProfile] = useState<Profile | null>(null)
  const [profileLoading, setProfileLoading] = useState(true)
  const [sports, setSports] = useState<string[]>([])
  const [usernameInput, setUsernameInput] = useState('')
  const [sportInput, setSportInput] = useState('')
  const [profileError, setProfileError] = useState<string | null>(null)
  const [savingProfile, setSavingProfile] = useState(false)
  const [avatarSaving, setAvatarSaving] = useState(false)
  const [editingField, setEditingField] = useState<'username' | 'sport' | 'weight' | 'height'|null>(null)
  const [weightInput, setWeightInput] = useState(profile?.weight || "")
  const [heightInput, setHeightInput] = useState(profile?.height || "")
  const [accountVisibility, setAccountVisibility] = useState<'public' | 'followers' | 'private'>('public')
  const [fieldVisibility, setFieldVisibility] = useState<Record<string, 'public' | 'followers' | 'private'>>({})
  const fileInputRef = useRef<HTMLInputElement | null>(null)
  useEffect(() => {
    setProfileLoading(true)
    api.getProfile(params.userId)
      .then(setProfile)
      .catch(() => setProfile(null))
      .finally(() => setProfileLoading(false))
  }, [api, params.userId])
  useEffect(() => {
    if (!profile?.isMe) return
    setUsernameInput(profile.username)
    setSportInput(profile.sport)
    setWeightInput(profile.weight || '')
    setHeightInput(profile.height || '')
    updateSessionUser({ username: profile.username, avatarUri: profile.avatarUri })
  }, [profile?.isMe, profile?.username, profile?.sport, profile?.weight, profile?.height, profile?.avatarUri, updateSessionUser])
  useEffect(() => { api.getSports().then(setSports).catch(() => setSports([])) }, [api])
  useEffect(() => {
    if (!profile) return
    setAccountVisibility(profile.visibility || 'public')
    setFieldVisibility(profile.fieldVisibility || {})
  }, [profile])
  if (profileLoading) return <Screen title="Profile" back><LoadingComponent /></Screen>
  if (!profile) return <Screen title="Profile" back><p className="empty">Profile not found.</p></Screen>

  const saveProfile = async () => {
    if (!profile || !profile.isMe) return
    const nextUsername = usernameInput.trim()
    if (!USERNAME_RE.test(nextUsername)) {
      setProfileError('Username must be 2 to 24 letters, numbers or underscores')
      return
    }

    if (!sportInput) {
      setProfileError('Select a sport')
      return
    }

    const patch: { username?: string; sport?: string; weight?: string; height?: string; visibility?: 'public' | 'followers' | 'private'; fieldVisibility?: Record<string, 'public' | 'followers' | 'private'> } = { visibility: accountVisibility, fieldVisibility }
    if (nextUsername !== profile.username) patch.username = nextUsername
    if (sportInput !== profile.sport) patch.sport = sportInput

    const nextWeight = weightInput.trim()
    if (nextWeight && nextWeight !== profile.weight) patch.weight = nextWeight

    const nextHeight = heightInput.trim()
    if (nextHeight && nextHeight !== profile.height) patch.height = nextHeight

    if (Object.keys(patch).length === 0) return

    setSavingProfile(true)
    setProfileError(null)
    try {
      const updated = await api.updateProfile(patch)
      setProfile(updated)
    } catch (err) {
      setProfileError((err as Error).message)
    } finally {
      setSavingProfile(false)
    }
  }

  const availableSports = sports.length ? sports : [profile.sport]

  const uploadAvatar = async (file: File) => {
    if (!profile.isMe) return
    if (file.size > 2 * 1024 * 1024) {
      setProfileError('Avatar must be 2 MB or smaller')
      return
    }
    setAvatarSaving(true)
    setProfileError(null)
    try {
      setProfile(await api.setAvatar(file))
    } catch (err) {
      setProfileError((err as Error).message)
    } finally {
      setAvatarSaving(false)
    }
  }

  return <Screen title="Profile" back><section className="profile">
    <div className="profile-avatar-wrap">
      <Avatar uri={profile.avatarUri} size={112} />
      {profile.isMe && <button
        type="button"
        className="profile-avatar-trigger"
        onClick={() => fileInputRef.current?.click()}
        disabled={avatarSaving}
        aria-label="Change profile photo"
      >
        <Camera size={18} />
      </button>}
    </div>
    <h2>{profile.username}</h2>
    {profile.isMe && <>
      <input
        ref={fileInputRef}
        className="profile-avatar-input"
        type="file"
        accept="image/jpeg,image/png,image/webp"
        onChange={(e) => {
          const file = e.target.files?.[0]
          if (file) void uploadAvatar(file)
          e.currentTarget.value = ''
        }}
      />
      {avatarSaving ? <p className="profile-avatar-status">Uploading...</p> : null}
    </>}
    <div className="profile-actions">{profile.isMe ? <><Button variant="light" onClick={() => navigate('/messages')}>Messages</Button><Button variant="light" onClick={() => navigate('/logs')}>Logs</Button></> : <><Button variant="light" onClick={async () => setProfile(await api.toggleFollow(profile.userId).then((r) => ({ ...profile, ...r })))}>{profile.isFollowing ? 'Unfollow' : 'Follow'}</Button><Button variant="light" onClick={() => navigate(`/chat/${profile.userId}`)}>Message</Button></>}</div>
    <dl className="profile-info">
      <div>
        <dt>Username</dt>
        <dd>
          {profile.isMe
            ? editingField === 'username'
              ? <input
                className="profile-inline-editor"
                value={usernameInput}
                onChange={(e) => setUsernameInput(e.target.value)}
                onBlur={() => setEditingField(null)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault()
                    setEditingField(null)
                  }
                  if (e.key === 'Escape') {
                    setUsernameInput(profile.username)
                    setEditingField(null)
                  }
                }}
                maxLength={24}
                autoComplete="off"
                autoFocus
              />
              : <button className="profile-inline-trigger" onClick={() => setEditingField('username')}>{usernameInput || profile.username}</button>
            : profile.username}
        </dd>
      </div>
      <div>
        <dt>Sport</dt>
        <dd>
          {profile.isMe
            ? editingField === 'sport'
              ? <select className="profile-inline-editor profile-inline-select" value={sportInput} onChange={(e) => setSportInput(e.target.value)} onBlur={() => setEditingField(null)} autoFocus>
                {availableSports.map((sport) => <option key={sport} value={sport}>{sport}</option>)}
                </select>
              : <button className="profile-inline-trigger" onClick={() => setEditingField('sport')}>{sportInput || profile.sport}</button>
            : profile.sport}
        </dd>
      </div>
       <div>
        <dt>Weight</dt>
        <dd>
          {profile.isMe
            ? editingField === 'weight'
              ? <input className="profile-inline-editor profile-inline-input" type="number" placeholder="Add weight" value={weightInput} onChange={(e) => setWeightInput(e.target.value)} onBlur={() => setEditingField(null)} autoFocus />
              : <button className="profile-inline-trigger" onClick={() => setEditingField('weight')}>{weightInput.trim() || 'Add weight'}</button>
            : profile.weight || 'Add weight'}
        </dd>
      </div>
       <div>
        <dt>Height</dt>
        <dd>
          {profile.isMe
            ? editingField === 'height'
              ? <input className="profile-inline-editor profile-inline-input" type="number" placeholder="Add height" value={heightInput} onChange={(e) => setHeightInput(e.target.value)} onBlur={() => setEditingField(null)} autoFocus />
              : <button className="profile-inline-trigger" onClick={() => setEditingField('height')}>{heightInput.trim() || 'Add height'}</button>
            : profile.height || 'Add height'}
        </dd>
      </div>
      <div><dt>User</dt><dd>{profile.bioTag}</dd></div>
      <div><dt>Join date</dt><dd>{formatDate(profile.joinDateIso)}</dd></div>
    </dl>
    {profile.isMe ? <><Button variant="red" className="profile-save-button" onClick={saveProfile}>{savingProfile ? 'Saving...' : 'Save profile'}</Button>{profileError ? <p className="form-error profile-edit-error">{profileError}</p> : null}</> : null}
    <div className="pr-grid"><button onClick={() => navigate(`/logs/detail?exercise=Bench%20Press&userId=${profile.userId}`)}><span>Bench</span><strong>{profile.prs.bench}</strong></button><button onClick={() => navigate(`/logs/detail?exercise=Squat&userId=${profile.userId}`)}><span>Squat</span><strong>{profile.prs.squat}</strong></button><button onClick={() => navigate(`/logs/detail?exercise=Deadlift&userId=${profile.userId}`)}><span>Deadlift</span><strong>{profile.prs.deadlift}</strong></button></div>
    {profile.isMe && <div className="profile-info" style={{ marginBottom: 16 }}>
      <label>Account visibility
        <select className="profile-inline-select" value={accountVisibility} onChange={(e) => setAccountVisibility(e.target.value as 'public' | 'followers' | 'private')}>
          <option value="public">Public</option><option value="followers">Followers only</option><option value="private">Private / hidden</option>
        </select>
      </label>
      {['avatar','username','sport','weight','height','age','bioTag','joinDate','prs'].map((field) => <label key={field}>
        {field} visibility
        <select className="profile-inline-select" value={fieldVisibility[field] || 'public'} onChange={(e) => setFieldVisibility((current) => ({ ...current, [field]: e.target.value as 'public' | 'followers' | 'private' }))}>
          <option value="public">Public</option><option value="followers">Followers only</option><option value="private">Private / hidden</option>
        </select>
      </label>)}
    </div>}
  </section></Screen>
}
