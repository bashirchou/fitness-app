import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { useData } from '../data/context'
import type { Profile } from '../data/types'
import { Avatar, Button, formatDate, Screen } from '../components/UI'

export function ProfilePage() {
  const { api } = useData()
  const params = useParams()
  const navigate = useNavigate()
  const [profile, setProfile] = useState<Profile | null>(null)
  useEffect(() => { api.getProfile(params.userId).then(setProfile).catch(() => setProfile(null)) }, [api, params.userId])
  if (!profile) return <Screen title="Profile" back><p className="empty">Loading...</p></Screen>

  return <Screen title="Profile" back><section className="profile">
    <Avatar uri={profile.avatarUri} size={112} /><h2>{profile.username}</h2>
    <div className="profile-actions">{profile.isMe ? <><Button variant="light" onClick={() => navigate('/messages')}>Messages</Button><Button variant="light" onClick={() => navigate('/settings')}>Settings</Button></> : <><Button variant="light" onClick={async () => setProfile(await api.toggleFollow(profile.userId).then((r) => ({ ...profile, ...r })))}>Follow</Button><Button variant="light" onClick={() => navigate(`/chat/${profile.userId}`)}>Message</Button></>}</div>
    <dl className="profile-info"><div><dt>User</dt><dd>{profile.bioTag}</dd></div><div><dt>Sport</dt><dd>{profile.sport}</dd></div><div><dt>Join date</dt><dd>{formatDate(profile.joinDateIso)}</dd></div></dl>
    <div className="pr-grid"><button onClick={() => navigate(`/logs/detail?exercise=Bench%20Press&userId=${profile.userId}`)}><span>Bench</span><strong>{profile.prs.bench}</strong></button><button onClick={() => navigate(`/logs/detail?exercise=Squat&userId=${profile.userId}`)}><span>Squat</span><strong>{profile.prs.squat}</strong></button><button onClick={() => navigate(`/logs/detail?exercise=Deadlift&userId=${profile.userId}`)}><span>Deadlift</span><strong>{profile.prs.deadlift}</strong></button></div>
  </section></Screen>
}
