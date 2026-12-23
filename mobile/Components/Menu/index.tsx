import { StyleSheet } from "react-native";
import { Button, Screen } from "../ui";

const ITEMS = ["Logs", "Calendar", "Explore", "Profile", "Messages", "1 Rep Max"];

export default function Menu({ navigation }: any) {
  return (
    <Screen title="RivAlly Fitness">
      {ITEMS.map((name) => (
        <Button
          key={name}
          label={name}
          style={styles.button}
          onPress={() => navigation.navigate(name)}
        />
      ))}
    </Screen>
  );
}

const styles = StyleSheet.create({
  button: { marginBottom: 12 },
});