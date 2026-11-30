import { StyleSheet, View } from "react-native";
import { useDataSource } from "../../data/DataSource";
import { formatDate, formatSet } from "../../data/format";
import { LogEntry } from "../../data/types";
import { useLoad } from "../../data/useLoad";
import { colors } from "../../theme";
import { Button, Screen, Status, Txt } from "../ui";

function WorkoutLogCard({ log, showExercise, onEdit }: { log: LogEntry; showExercise: boolean; onEdit?: () => void }) {
  return (
    <View style={styles.card}>
      <View style={styles.cardTop}>
        <Txt style={styles.date}>{formatDate(log.dateIso)}</Txt>
        {onEdit ? <Button label="EDIT" variant="dark" size={22} style={styles.edit} onPress={onEdit} /> : null}
      </View>
      {showExercise ? <Txt style={styles.exercise}>{log.exerciseName}</Txt> : null}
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

  return (
    <Screen title={exercise ? `${exercise} Logs` : "Logs"} scroll onBack={() => navigation.goBack()}>
      <Status loading={loading} error={error} empty={logs.length === 0} emptyText="no logs yet" />
      {logs.map((log) => (
        <WorkoutLogCard
          key={log.id}
          log={log}
          showExercise={!exercise}
          onEdit={log.userId === session?.user.id ? () => navigation.navigate("AddLog", { log }) : undefined}
        />
      ))}
    </Screen>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: colors.light, padding: 16, marginBottom: 14 },
  cardTop: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 8 },
  date: { color: colors.red, fontSize: 30 },
  edit: { minHeight: 40, minWidth: 80 },
  exercise: { color: colors.dark, fontSize: 28, marginBottom: 4 },
  setRow: { flexDirection: "row", justifyContent: "space-between", paddingVertical: 4 },
  setText: { color: colors.dark, fontSize: 28 },
  notes: { color: colors.gray, fontSize: 22, marginTop: 6 },
});
