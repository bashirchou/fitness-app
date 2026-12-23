import { StatusBar } from 'expo-status-bar';
import { useFonts } from 'expo-font';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { StyleSheet, View } from 'react-native';
import { DataSourceProvider } from './data/DataSource';
import { colors } from './theme';
import Login from './Components/Login';
import SignUp from './Components/SignUp';
import Menu from './Components/Menu';
import Logs from './Components/Logs';
import ExerciseLogs from './Components/ExerciseLogs';
import AddLog from './Components/AddLog';
import Calendar from './Components/Calendar';
import Profile from './Components/Profile';
import EditProfile from './Components/EditProfile';
import Messages from './Components/Messages';
import Chat from './Components/Chat';
import Explore from './Components/Explore';
import Settings from './Components/Settings';
import OneRepMax from './Components/OneRepMax';

const Stack = createNativeStackNavigator();

const theme = {
  dark: true,
  colors: {
    primary: colors.red,
    background: colors.background,
    card: colors.background,
    text: colors.white,
    border: 'transparent',
    notification: colors.red,
  },
  fonts: {
    regular: { fontFamily: 'Jersey10', fontWeight: '400' },
    medium: { fontFamily: 'Jersey10', fontWeight: '400' },
    bold: { fontFamily: 'Jersey10', fontWeight: '400' },
    heavy: { fontFamily: 'Jersey10', fontWeight: '400' },
  },
};

export default function App() {
  const [fontsLoaded] = useFonts({
    Jersey10: require('./assets/fonts/Jersey10-Regular.ttf'),
  });

  if (!fontsLoaded) {
    return null;
  }

  return (
    <DataSourceProvider>
      <View style={styles.appContainer}>
        <NavigationContainer theme={theme}>
          <Stack.Navigator
            initialRouteName="Login"
            screenOptions={{
              headerShown: false,
              contentStyle: { backgroundColor: colors.background },
            }}
          >
            <Stack.Screen name="Login" component={Login} />
            <Stack.Screen name="SignUp" component={SignUp} />
            <Stack.Screen name="Menu" component={Menu} />
            <Stack.Screen name="Logs" component={Logs} />
            <Stack.Screen name="ExerciseLogs" component={ExerciseLogs} />
            <Stack.Screen name="AddLog" component={AddLog} />
            <Stack.Screen name="Calendar" component={Calendar} />
            <Stack.Screen name="Profile" component={Profile} />
            <Stack.Screen name="EditProfile" component={EditProfile} />
            <Stack.Screen name="Messages" component={Messages} />
            <Stack.Screen name="Chat" component={Chat} />
            <Stack.Screen name="Explore" component={Explore} />
            <Stack.Screen name="Settings" component={Settings} />
            <Stack.Screen name="1 Rep Max" component={OneRepMax} />
          </Stack.Navigator>
        </NavigationContainer>

        <StatusBar style="light" />
      </View>
    </DataSourceProvider>
  );
}

const styles = StyleSheet.create({
  appContainer: {
    flex: 1,
    backgroundColor: colors.background,
  },
});
