import { useEffect } from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';
import * as Google from 'expo-auth-session/providers/google';
import * as WebBrowser from 'expo-web-browser';
import { DataMode } from '../../data/types';
import { colors } from '../../theme';
import { Txt } from '../ui';

// Lets the sign-in popup used on the web hand control back to the app when Google is done.
WebBrowser.maybeCompleteAuthSession();

// Google OAuth client ids (public values, set when building the app). Each platform has its own.
const IDS = {
  web: process.env.EXPO_PUBLIC_GOOGLE_CLIENT_ID || '',
  ios: process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID || '',
  android: process.env.EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID || '',
};
const idForThisPlatform = Platform.OS === 'ios' ? IDS.ios : Platform.OS === 'android' ? IDS.android : IDS.web;

type Props = {
  mode: DataMode;
  busy?: boolean;
  onToken: (idToken: string) => void;
  onError: (message: string) => void;
};

// The white "Continue with Google" button (a plain G tile, not the official logo).
function GoogleLook({ onPress, busy, disabled }: { onPress: () => void; busy?: boolean; disabled?: boolean }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Continue with Google"
      onPress={busy || disabled ? undefined : onPress}
      style={({ pressed }) => [styles.button, pressed && styles.pressed, (busy || disabled) && styles.off]}
    >
      <View style={[styles.tile, styles.tileDark]}>
        <Txt style={styles.g}>G</Txt>
      </View>
      <Txt style={styles.label}>{busy ? '...' : 'Continue with Google'}</Txt>
      <View style={styles.tile} />
    </Pressable>
  );
}

// Only rendered when a client id exists, because the Google hook throws without one.
function RealGoogleButton({ busy, onToken, onError }: Omit<Props, 'mode'>) {
  const [request, response, promptAsync] = Google.useIdTokenAuthRequest({
    clientId: IDS.web,
    webClientId: IDS.web,
    iosClientId: IDS.ios,
    androidClientId: IDS.android,
  });

  useEffect(() => {
    if (!response) return;
    if (response.type === 'success') {
      const idToken = response.params?.id_token;
      if (idToken) onToken(idToken);
      else onError('Google did not return a token');
    } else if (response.type === 'error') {
      onError('Google sign-in failed');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [response]);

  return <GoogleLook busy={busy} disabled={!request} onPress={() => promptAsync()} />;
}

export default function GoogleButton({ mode, busy, onToken, onError }: Props) {
  // Mock mode never contacts Google: it signs in as the mock user.
  if (mode === 'mock') return <GoogleLook busy={busy} onPress={() => onToken('mock')} />;
  if (!idForThisPlatform) return <GoogleLook onPress={() => onError('Google sign-in is not set up yet')} />;
  return <RealGoogleButton busy={busy} onToken={onToken} onError={onError} />;
}

const styles = StyleSheet.create({
  button: { backgroundColor: colors.white, minHeight: 56, paddingHorizontal: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  pressed: { opacity: 0.7 },
  off: { opacity: 0.5 },
  tile: { width: 34, height: 34, alignItems: 'center', justifyContent: 'center' },
  tileDark: { backgroundColor: colors.dark },
  g: { color: colors.white, fontSize: 28 },
  label: { color: colors.dark, fontSize: 28 },
});
