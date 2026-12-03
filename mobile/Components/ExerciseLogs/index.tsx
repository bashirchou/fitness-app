import { StyleSheet, View } from "react-native";
import { useDataSource } from "../../data/DataSource";
import { formatDate, formatSet } from "../../data/format";
import { LogEntry } from "../../data/types";
import { useLoad } from "../../data/useLoad";
import { colors } from "../../theme";
import { BannerButton, Button, Screen, Status, Txt } from "../ui";
import { useState } from "react";

function WorkoutLogCard({ log, onEdit }: { log: LogEntry; onEdit?: () => void }) {
  return (
    <View style={styles.card}>
      <View style={styles.cardTop}>
        <Txt style={styles.exercise}>{log.exerciseName}</Txt>
        {onEdit ? <Button label="EDIT" variant="dark" size={22} style={styles.edit} onPress={onEdit} /> : null}
      </View>
      {log.sets.map((s) => (
        <View key={s.setNumber} style={styles.setRow}>
          <Txt style={styles.setText}>Set {s.setNumber}</Txt>
          <Txt style={styles.setText}>{formatSet(s.weight, s.reps)}</Txt>
        </View>
      ))}
      {log.notes ? <Txt style={styles.notes}>{log.notes}</Txt> : null}
    </View>
  );
}

// Route params: userId (default: me), exercise (optional), date (optional).
export default function ExerciseLogs({ navigation, route }: any) {
  const { api, session } = useDataSource();
  const { userId, exercise, date } = route.params ?? {};
  const { data, loading, error } = useLoad(() => api.getLogs({ userId, exercise, date }), [api, userId, exercise, date]);
  const logs = data ?? [];
  const isOwnPage = !userId || userId === "me";
  const [confirmDelete, setConfirmDelete] = useState(false);

  const deleteDate = async () => {
    if (!date) return;
    if (!confirmDelete) {
      setConfirmDelete(true);
      return;
    }
    await api.deleteLogsByDate(date);
    navigation.goBack();
  };

  return (
    <Screen
      title={date ? formatDate(date) : exercise ? `${exercise} Logs` : "Logs"}
      scroll
      onBack={() => navigation.goBack()}
      right={isOwnPage && date ? (
        <BannerButton label="+ new" onPress={() => navigation.navigate("AddLog", { date })} />
      ) : undefined}
    >
      <Status loading={loading} error={error} empty={logs.length === 0} emptyText="no logs yet" />
      {logs.map((log) => (
        <WorkoutLogCard
          key={log.id}
          log={log}
          onEdit={log.userId === session?.user.id ? () => navigation.navigate("AddLog", { log }) : undefined}
        />
      ))}
      {isOwnPage && date ? (
        <Button
          label={confirmDelete ? "Confirm Delete All" : "Delete All"}
          variant="red"
          onPress={deleteDate}
          style={styles.deleteButton}
        />
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: colors.light, padding: 16, marginBottom: 14 },
  cardTop: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 8 },
  edit: { minHeight: 40, minWidth: 80 },
  exercise: { color: colors.dark, fontSize: 28 },
  setRow: { flexDirection: "row", justifyContent: "space-between", paddingVertical: 4 },
  setText: { color: colors.dark, fontSize: 28 },
  notes: { color: colors.gray, fontSize: 22, marginTop: 6 },
  deleteButton: { marginTop: 16 },
});
