import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useDataSource } from '../../data/DataSource';
import { colors } from '../../theme';
import { Button, Field, Screen, Txt } from '../ui';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Shared by the Login and Sign Up views (same layout, different title/label/action).
export default function AuthForm({ kind, navigation }: { kind: 'login' | 'signup'; navigation: any }) {
  const { mode, login, signup } = useDataSource();
  const isLogin = kind === 'login';
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<{ email?: string; password?: string }>({});
  const [formError, setFormError] = useState<string | undefined>();
  const [busy, setBusy] = useState(false);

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
    if (Object.keys(next).length) return;

    setBusy(true);
    try {
      await (isLogin ? login : signup)(email.trim(), password);
      navigation.reset({ index: 0, routes: [{ name: 'Menu' }] });
    } catch (e) {
      setFormError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen title={isLogin ? 'Login' : 'Sign up'}>
      <View style={styles.form}>
        <Field label="Email" value={email} onChangeText={setEmail} keyboardType="email-address" error={errors.email} />
        <Field label="Password" value={password} onChangeText={setPassword} secure error={errors.password} />

        <Pressable style={styles.switchRow} onPress={() => navigation.replace(isLogin ? 'SignUp' : 'Login')}>
          <Txt style={styles.link}>{isLogin ? 'Sign up' : 'Already have an account?'}</Txt>
        </Pressable>

        {formError ? <Txt style={styles.formError}>{formError}</Txt> : null}
        <Button label={isLogin ? 'Login' : 'Sign up'} onPress={submit} loading={busy} />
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
  source: { marginTop: 'auto', alignSelf: 'center', padding: 16 },
  sourceText: { color: colors.gray, fontSize: 22 },
});
