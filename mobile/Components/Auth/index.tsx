import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useDataSource } from '../../data/DataSource';
import { colors } from '../../theme';
import { Button, Field, Screen, Txt } from '../ui';
// Google sign-in is switched off for now (see the README). To turn it back on, uncomment the 4 marked
// places in this file: this import, `loginWithGoogle`, the `onGoogleToken` function and the button JSX.
// import GoogleButton from './GoogleButton';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Shared by the Login and Sign Up views (same layout, different title/label/action).
export default function AuthForm({ kind, navigation }: { kind: 'login' | 'signup'; navigation: any }) {
  const { mode, login, signup, forgotPassword /* , loginWithGoogle */ } = useDataSource();
  const isLogin = kind === 'login';
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<{ email?: string; password?: string }>({});
  const [formError, setFormError] = useState<string | undefined>();
  const [formNotice, setFormNotice] = useState<string | undefined>();
  const [busy, setBusy] = useState(false);
  const [resetBusy, setResetBusy] = useState(false);

  const submit = async () => {
    const next: { email?: string; password?: string } = {};
    // Mock mode accepts any credentials (see SPECS section 12).
    if (mode === 'db') {
      if (!EMAIL_RE.test(email.trim())) next.email = 'enter a valid email';
      if (!password) next.password = 'enter a password';
      else if (!isLogin && password.length < 6) next.password = 'at least 6 characters';
    }
    setErrors(next);
    setFormError(undefined);
    setFormNotice(undefined);
    if (Object.keys(next).length) return;

    setBusy(true);
    try {
      if (isLogin) {
        await login(email.trim(), password);
        navigation.reset({ index: 0, routes: [{ name: 'Menu' }] });
      } else {
        setFormNotice(await signup(email.trim(), password));
        setPassword('');
      }
    } catch (e) {
      setFormError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const requestReset = async () => {
    setFormError(undefined);
    setFormNotice(undefined);
    if (mode === 'db' && !EMAIL_RE.test(email.trim())) {
      setErrors({ email: 'enter your account email first' });
      return;
    }
    setResetBusy(true);
    try {
      setFormNotice(await forgotPassword(email.trim()));
    } catch (e) {
      setFormError((e as Error).message);
    } finally {
      setResetBusy(false);
    }
  };

  /* Google sign-in (switched off)
  const onGoogleToken = async (idToken: string) => {
    setErrors({});
    setFormError(undefined);
    setBusy(true);
    try {
      await loginWithGoogle(idToken);
      navigation.reset({ index: 0, routes: [{ name: 'Menu' }] });
    } catch (e) {
      setFormError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  */

  return (
    <Screen title={isLogin ? 'Login' : 'Sign up'} scroll>
      <View style={styles.form}>
        <Field label="Email" value={email} onChangeText={setEmail} keyboardType="email-address" error={errors.email} />
        <Field label="Password" value={password} onChangeText={setPassword} secure error={errors.password} />

        <Pressable style={styles.switchRow} onPress={() => navigation.replace(isLogin ? 'SignUp' : 'Login')}>
          <Txt style={styles.link}>{isLogin ? 'Sign up' : 'Already have an account?'}</Txt>
        </Pressable>

        {formError ? <Txt style={styles.formError}>{formError}</Txt> : null}
        {formNotice ? <Txt style={styles.formNotice}>{formNotice}</Txt> : null}
        {isLogin ? (
          <Pressable style={styles.switchRow} onPress={requestReset} disabled={busy || resetBusy}>
            <Txt style={styles.link}>{resetBusy ? 'sending reset email...' : 'Forgot password?'}</Txt>
          </Pressable>
        ) : null}
        <Button label={isLogin ? 'Login' : 'Sign up'} onPress={submit} loading={busy} />

        {/* Google sign-in (switched off)
        <View style={styles.orRow}>
          <View style={styles.line} />
          <Txt style={styles.or}>or</Txt>
          <View style={styles.line} />
        </View>
        <GoogleButton mode={mode} busy={busy} onToken={onGoogleToken} onError={setFormError} />
        */}
      </View>

      <Pressable style={styles.source} onPress={() => navigation.navigate('Settings')}>
        <Txt style={styles.sourceText}>data source: {mode === 'db' ? 'database' : 'mock'} (change)</Txt>
      </Pressable>
    </Screen>
  );
}

const styles = StyleSheet.create({
  form: { marginTop: 24 },
  switchRow: { alignSelf: 'flex-end', paddingVertical: 8, marginBottom: 8 },
  link: { color: colors.red, fontSize: 26 },
  formError: { color: colors.red, fontSize: 24, marginBottom: 8, textAlign: 'center' },
  formNotice: { color: '#8be1a0', fontSize: 22, marginBottom: 8, textAlign: 'center' },
  orRow: { flexDirection: 'row', alignItems: 'center', gap: 14, marginVertical: 24 },
  line: { flex: 1, height: 2, backgroundColor: colors.gray },
  or: { color: colors.gray, fontSize: 24 },
  source: { marginTop: 'auto', alignSelf: 'center', padding: 16 },
  sourceText: { color: colors.gray, fontSize: 22 },
});
