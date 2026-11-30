import { useEffect, useState } from "react";
import { StyleSheet, View } from "react-native";
import { useDataSource } from "../../data/DataSource";
import { useDebounced } from "../../data/useDebounced";
import { colors } from "../../theme";
import { Button, Field, Screen, SegmentedControl, Txt } from "../ui";

const DB_LABEL = "DATABASE";
const MOCK_LABEL = "MOCK DATA";

export default function Settings({ navigation }: any) {
  const { mode, setMode, api, apiUrl, setApiUrl, logout } = useDataSource();
  const [status, setStatus] = useState<"checking" | "ok" | "down">("checking");

  // Re-check the connection when the (debounced) URL or the mode changes.
  const checkedUrl = useDebounced(apiUrl, 400);
  useEffect(() => {
    if (mode === "mock") return;
    setStatus("checking");
    let live = true;
    api.health().then((ok) => live && setStatus(ok ? "ok" : "down"));
    return () => {
      live = false;
    };
  }, [api, checkedUrl, mode]);

  const toLogin = () => navigation.reset({ index: 0, routes: [{ name: "Login" }] });

  // Switching data source signs out and returns to Login (SPECS section 12).
  const selectSource = (label: string) => {
    const next = label === MOCK_LABEL ? "mock" : "db";
    if (next === mode) return;
    setMode(next);
    toLogin();
  };

  const statusText = mode === "mock" ? "mock data, no server needed" : status === "checking" ? "checking..." : status === "ok" ? "ok" : "unreachable";
  const statusColor = mode === "mock" || status === "ok" ? colors.green : status === "down" ? colors.red : colors.gray;

  return (
    <Screen title="Settings" scroll onBack={() => navigation.goBack()}>
      <Txt style={styles.label}>Data source</Txt>
      <SegmentedControl options={[DB_LABEL, MOCK_LABEL]} selected={mode === "mock" ? MOCK_LABEL : DB_LABEL} onSelect={selectSource} />
      <Txt style={styles.help}>database: values come from the API.</Txt>
      <Txt style={styles.help}>mock: sample values, no server needed.</Txt>

      <View style={styles.apiField}>
        <Field label="API URL" value={apiUrl} onChangeText={setApiUrl} editable={mode === "db"} keyboardType="url" />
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
