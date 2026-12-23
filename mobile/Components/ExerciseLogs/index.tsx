import { StyleSheet, View, Alert, Pressable } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useDataSource } from "../../data/DataSource";
import { formatDate, formatSet } from "../../data/format";
import { LogEntry } from "../../data/types";
import { useLoad } from "../../data/useLoad";
import { colors } from "../../theme";
import { BannerButton, Button, Screen, Status, Txt } from "../ui";
import { useState } from "react";

function WorkoutLogCard({ log, onEdit, onDelete, deleting }: { log: LogEntry; onEdit?: () => void; onDelete?: () => void; deleting?: boolean }) {
  return (
    <View style={styles.card}>
      <View style={styles.cardTop}>
        <Txt style={styles.exercise}>{log.exerciseName}</Txt>
        {onEdit || onDelete ? (
          <View style={styles.cardActions}>
            {onEdit ? <Button label="EDIT" variant="dark" size={22} style={styles.edit} onPress={onEdit} /> : null}
            {onDelete ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Delete ${log.exerciseName} log`}
                disabled={deleting}
                onPress={onDelete}
                style={[styles.deleteLog, deleting && styles.deleteDisabled]}
              >
                <Ionicons name="trash" size={22} color={colors.white} />
              </Pressable>
            ) : null}
          </View>
        ) : null}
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
  const { api, session, notify } = useDataSource();
  const { userId, exercise, date } = route.params ?? {};
  const { data, loading, error, reload } = useLoad(() => api.getLogs({ userId, exercise, date }), [api, userId, exercise, date]);
  const logs = data ?? [];
  const isOwnPage = !userId || userId === "me";
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deletingLogId, setDeletingLogId] = useState<string | null>(null);

  const deleteDate = async () => {
    if (!date) return;
    if (!confirmDelete) {
      setConfirmDelete(true);
      return;
    }
    try {
      await api.deleteLogsByDate(date);
      notify('Logs deleted');
      navigation.goBack();
    } catch (err) {
      notify((err as Error).message, 'error');
    }
  };

  const deleteLog = (log: LogEntry) => {
    if (deletingLogId) return;
    Alert.alert(
      "Delete log",
      `Delete ${log.exerciseName} for ${formatDate(log.dateIso)}?`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: async () => {
            setDeletingLogId(log.id);
            try {
              await api.deleteLog(log.id);
              notify(`Deleted log for ${log.exerciseName}`, "success");
              reload();
            } catch (error) {
              notify("Failed to delete log", "error");
            } finally {
              setDeletingLogId(null);
            }
          },
        },
      ],
    );
  };

  return (
    <Screen
      title={date ? formatDate(date) : exercise ? `${exercise} Logs` : "Logs"}
      scroll
      onBack={() => navigation.goBack()}
      right={
        isOwnPage && date ? (
          <BannerButton label="+ new" onPress={() => navigation.navigate("AddLog", { date })} />
        ) : undefined
      }
    >
      <Status loading={loading} error={error} empty={logs.length === 0} emptyText="no logs yet" />
      {logs.map((log) => (
        <WorkoutLogCard
          key={log.id}
          log={log}
          onEdit={log.userId === session?.user.id ? () => navigation.navigate("AddLog", { log }) : undefined}
          onDelete={isOwnPage && log.userId === session?.user.id ? () => deleteLog(log) : undefined}
          deleting={deletingLogId === log.id}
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
  cardActions: { flexDirection: "row", gap: 8 },
  edit: { minHeight: 40, minWidth: 80 },
  deleteLog: { minHeight: 40, minWidth: 44, alignItems: "center", justifyContent: "center", backgroundColor: colors.red },
  deleteDisabled: { opacity: 0.55 },
  exercise: { color: colors.dark, fontSize: 28, flexShrink: 1 },
  setRow: { flexDirection: "row", justifyContent: "space-between", paddingVertical: 4 },
  setText: { color: colors.dark, fontSize: 28 },
  notes: { color: colors.gray, fontSize: 22, marginTop: 6 },
  deleteButton: { marginTop: 16 },
});
