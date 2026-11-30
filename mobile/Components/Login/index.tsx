import AuthForm from '../Auth';

export default function Login({ navigation }: any) {
  return <AuthForm kind="login" navigation={navigation} />;
}
