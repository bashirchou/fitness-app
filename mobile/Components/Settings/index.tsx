import { useEffect, useState } from "react";
import { StyleSheet, View } from "react-native";
import { useDataSource } from "../../data/DataSource";
import { useDebounced } from "../../data/useDebounced";
import { colors } from "../../theme";
import { Button, Field, Screen, Txt } from "../ui";

export default function Settings({ navigation }: any) {
  const { api, apiUrl, setApiUrl, logout } = useDataSource();
  const [status, setStatus] = useState<"checking" | "ok" | "down">("checking");

  // Re-check the connection when the (debounced) URL changes.
  const checkedUrl = useDebounced(apiUrl, 400);
  useEffect(() => {
    setStatus("checking");
    let live = true;
    api.health().then((ok) => live && setStatus(ok ? "ok" : "down"));
    return () => {
      live = false;
    };
  }, [api, checkedUrl]);

  const toLogin = () => navigation.reset({ index: 0, routes: [{ name: "Login" }] });

  const statusText = status === "checking" ? "checking..." : status === "ok" ? "ok" : "unreachable";
  const statusColor = status === "ok" ? colors.green : status === "down" ? colors.red : colors.gray;

  return (
    <Screen title="Settings" scroll onBack={() => navigation.goBack()}>
      <Txt style={styles.label}>Server</Txt>
      <Txt style={styles.help}>All values come from the API.</Txt>

      <View style={styles.apiField}>
        <Field label="API URL" value={apiUrl} onChangeText={setApiUrl} keyboardType="url" />
      </View>

      <View style={styles.statusRow}>
        <Txt style={styles.label}>connection:</Txt>
        <Txt style={[styles.label, { color: statusColor }]}>{statusText}</Txt>
      </View>

      <Button
        label="Log out"
        style={styles.logout}
        onPress={() => {
          logout();
          toLogin();
        }}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  label: { fontSize: 24, marginBottom: 8 },
  help: { color: colors.gray, fontSize: 22 },
  apiField: { marginTop: 32 },
  statusRow: { flexDirection: "row", gap: 10 },
  logout: { marginTop: 40 },
});
