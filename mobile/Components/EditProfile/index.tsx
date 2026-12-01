import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useDataSource } from '../../data/DataSource';
import { PhotoSource, pickSquarePhoto } from '../../data/photo';
import { ProfilePatch } from '../../data/types';
import { useLoad } from '../../data/useLoad';
import { colors } from '../../theme';
import { Avatar, Button, CameraIcon, Field, PickerField, Screen, Status, Txt } from '../ui';
import PhotoSheet from './PhotoSheet';

const USERNAME_RE = /^[A-Za-z0-9_]{2,24}$/;

// Change your photo (applies at once) and your username, sport and about text (applied by Save).
export default function EditProfile({ navigation }: any) {
  const { api } = useDataSource();
  const { data: me, loading, error } = useLoad(() => api.getProfile(), [api]);
  const { data: sports } = useLoad(() => api.getSports(), [api]);

  const [username, setUsername] = useState('');
  const [sport, setSport] = useState('');
  const [about, setAbout] = useState('');
  const [avatarUri, setAvatarUri] = useState<string | null>(null);
  const [errors, setErrors] = useState<{ username?: string; about?: string }>({});
  const [formError, setFormError] = useState<string | undefined>();
  const [saving, setSaving] = useState(false);
  const [sportOpen, setSportOpen] = useState(false);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [photoBusy, setPhotoBusy] = useState(false);
  const [photoError, setPhotoError] = useState<string | undefined>();

  // Fill the form once, the first time the profile arrives. Later reloads must not wipe what you typed.
  const filled = useRef(false);
  useEffect(() => {
    if (me && !filled.current) {
      filled.current = true;
      setUsername(me.username);
      setSport(me.sport);
      setAbout(me.bioTag);
      setAvatarUri(me.avatarUri);
    }
  }, [me]);

  const choosePhoto = async (source: PhotoSource) => {
    setSheetOpen(false);
    setPhotoError(undefined);
    try {
      const uri = await pickSquarePhoto(source);
      if (!uri) return; // cancelled
      setPhotoBusy(true);
      setAvatarUri((await api.setAvatar(uri)).avatarUri);
    } catch (e) {
      setPhotoError((e as Error).message);
    } finally {
      setPhotoBusy(false);
    }
  };

  const removePhoto = async () => {
    setSheetOpen(false);
    setPhotoError(undefined);
    setPhotoBusy(true);
    try {
      setAvatarUri((await api.removeAvatar()).avatarUri);
    } catch (e) {
      setPhotoError((e as Error).message);
    } finally {
      setPhotoBusy(false);
    }
  };

  const save = async () => {
    if (!me) return;
    const name = username.trim();
    const text = about.trim();
    const next: { username?: string; about?: string } = {};
    const patch: ProfilePatch = {};

    // Only send what changed, so keeping an old (even longer) username never blocks saving something else.
    if (name !== me.username) {
      if (USERNAME_RE.test(name)) patch.username = name;
      else next.username = '2 to 24 letters, numbers or underscores';
    }
    if (sport !== me.sport) patch.sport = sport;
    if (text !== me.bioTag) {
      if (text && text.length <= 60) patch.bioTag = text;
      else next.about = 'write 1 to 60 characters';
    }
    setErrors(next);
    setFormError(undefined);
    if (Object.keys(next).length) return;
    if (!Object.keys(patch).length) return navigation.goBack();

    setSaving(true);
    try {
      await api.updateProfile(patch);
      navigation.goBack();
    } catch (e) {
      const message = (e as Error).message;
      if (/username/i.test(message)) setErrors({ username: message });
      else setFormError(message);
      setSaving(false);
    }
  };

  return (
    <Screen title="Edit Profile" scroll onBack={() => navigation.goBack()}>
      <Status loading={loading} error={error} empty={!me} />
      {me ? (
        <>
          <View style={styles.photo}>
            <Pressable onPress={() => setSheetOpen(true)} accessibilityLabel="Change photo">
              <Avatar uri={avatarUri} size={140} />
              <View style={styles.badge}>
                <CameraIcon size={22} />
              </View>
            </Pressable>
            <Pressable onPress={() => setSheetOpen(true)} disabled={photoBusy} accessibilityLabel="change photo link">
              <Txt style={styles.changePhoto}>{photoBusy ? 'saving photo...' : 'change photo'}</Txt>
            </Pressable>
            {photoError ? <Txt style={styles.error}>{photoError}</Txt> : null}
          </View>

          <Field label="Username" value={username} onChangeText={setUsername} maxLength={24} error={errors.username} />
          <Txt style={styles.hint}>letters, numbers and underscores, 2 to 24</Txt>

          <PickerField label="Sport" value={sport} dropdown onPress={() => setSportOpen((o) => !o)} />
          {sportOpen ? (
            <View style={styles.options}>
              {(sports ?? [sport]).map((name) => (
                <Pressable
                  key={name}
                  style={styles.option}
                  onPress={() => {
                    setSport(name);
                    setSportOpen(false);
                  }}
                >
                  <Txt style={styles.optionText}>{name}</Txt>
                </Pressable>
              ))}
            </View>
          ) : null}

          <Field label="About" value={about} onChangeText={setAbout} maxLength={60} error={errors.about} />

          {formError ? <Txt style={styles.error}>{formError}</Txt> : null}
          <Button label="Save" onPress={save} loading={saving} />
          <Pressable style={styles.cancel} onPress={() => navigation.goBack()}>
            <Txt style={styles.cancelText}>cancel</Txt>
          </Pressable>
        </>
      ) : null}

      <PhotoSheet visible={sheetOpen} hasPhoto={!!avatarUri} onClose={() => setSheetOpen(false)} onPick={choosePhoto} onRemove={removePhoto} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  photo: { alignItems: 'center', marginTop: 4, marginBottom: 24 },
  badge: {
    position: 'absolute',
    right: 0,
    bottom: 0,
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.red,
    borderWidth: 3,
    borderColor: colors.dark,
    alignItems: 'center',
    justifyContent: 'center',
  },
  changePhoto: { color: colors.red, fontSize: 26, marginTop: 12 },
  hint: { color: colors.gray, fontSize: 20, marginTop: -8, marginBottom: 16 },
  options: { backgroundColor: colors.light, marginTop: -12, marginBottom: 16 },
  option: { padding: 14, borderBottomWidth: 2, borderBottomColor: colors.gray },
  optionText: { color: colors.dark },
  error: { color: colors.red, fontSize: 22, marginTop: 8, textAlign: 'center' },
  cancel: { alignSelf: 'center', padding: 16 },
  cancelText: { color: colors.red, fontSize: 26 },
});
