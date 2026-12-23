import { ActivityIndicator, Pressable, StyleSheet, View } from "react-native";
import { useEffect, useRef, useState } from "react";
import { useDataSource } from "../../data/DataSource";
import { formatDate, todayIso } from "../../data/format";
import { LogEntry } from "../../data/types";
import { useLoad } from "../../data/useLoad";
import { colors } from "../../theme";
import { Button, Field, PickerField, Screen, Txt } from "../ui";

type SetDraft = { weight: string; reps: string };

// Route params: log (edit mode), date (preset day, also returned from the Calendar in pick mode).
export default function AddLog({ navigation, route }: any) {
  const { api, notify } = useDataSource();
  const log: LogEntry | undefined = route.params?.log;
  const isEdit = !!log;

  const [exercise, setExercise] = useState(log?.exerciseName ?? "Bench Press");
  const [date, setDate] = useState<string>(route.params?.date ?? log?.dateIso ?? todayIso());
  const [sets, setSets] = useState<SetDraft[]>(
    log ? log.sets.map((s) => ({ weight: String(s.weight), reps: String(s.reps) })) : [{ weight: "", reps: "" }]
  );
  const [notes, setNotes] = useState(log?.notes ?? "");
  const [pickerOpen, setPickerOpen] = useState(false);
  const [exerciseSearch, setExerciseSearch] = useState("");
  const [setsError, setSetsError] = useState<string | undefined>();
  const [formError, setFormError] = useState<string | undefined>();
  const [busy, setBusy] = useState(false);
  const saveLock = useRef(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const {
    data: exercises,
    loading: exercisesLoading,
    error: exercisesError,
    reload: reloadExercises,
  } = useLoad(() => api.getExercises(), [api]);

  // The Calendar (pick mode) sends the chosen day back as a route param.
  useEffect(() => {
    if (route.params?.date) setDate(route.params.date);
  }, [route.params?.date]);

  const updateSet = (index: number, patch: Partial<SetDraft>) =>
    setSets((all) => all.map((s, i) => (i === index ? { ...s, ...patch } : s)));
  const addSet = () => setSets((all) => [...all, { ...all[all.length - 1] }]);
  const removeSet = (index: number) => setSets((all) => (all.length > 1 ? all.filter((_, i) => i !== index) : all));

  const save = async () => {
    if (saveLock.current || busy) return;
    saveLock.current = true;

    const exerciseName = exercise.trim();
    if (!exerciseName) {
      setFormError("choose or enter an exercise");
      saveLock.current = false;
      return;
    }
    setExercise(exerciseName);
    const parsed = sets.map((s) => ({ weight: Number(s.weight), reps: Number(s.reps) }));
    const valid = parsed.every((s) => s.weight > 0 && s.weight <= 2000 && Number.isInteger(s.reps) && s.reps > 0);
    setFormError(undefined);
    if (!valid) {
      setSetsError("every set needs a weight above 0 and a whole number of reps");
      saveLock.current = false;
      return;
    }
    setSetsError(undefined);
    saveLock.current = true;
    setBusy(true);
    try {
      await api.saveLog({ exercise: exerciseName, date, notes: notes.trim() || null, sets: parsed }, log?.id);
      notify(isEdit ? 'Log updated' : 'Log created');
      navigation.goBack();
    } catch (e) {
      const message = (e as Error).message;
      setFormError(message);
      notify(message, 'error');
      setBusy(false);
    }
  };

  const saveAndAddAnother = async () => {
    if (isEdit) return;
    const exerciseName = exercise.trim();
    if (!exerciseName) {
      setFormError("choose or enter an exercise");
      return;
    }
    const parsed = sets.map((s) => ({ weight: Number(s.weight), reps: Number(s.reps) }));
    const valid = parsed.every((s) => s.weight > 0 && s.weight <= 2000 && Number.isInteger(s.reps) && s.reps > 0);
    setFormError(undefined);
    if (!valid) {
      setSetsError("every set needs a weight above 0 and a whole number of reps");
      return;
    }
    setSetsError(undefined);
    setBusy(true);
    try {
      await api.saveLog({ exercise: exerciseName, date, notes: notes.trim() || null, sets: parsed });
      notify('Log added');
      setExercise("Bench Press");
      setSets([{ weight: "", reps: "" }]);
      setNotes("");
      setBusy(false);
    } catch (e) {
      const message = (e as Error).message;
      setFormError(message);
      notify(message, 'error');
      setBusy(false);
    }
  };

  const remove = async () => {
    if (!log) return;
    if (!confirmDelete) {
      setConfirmDelete(true);
      return;
    }
    try {
      await api.deleteLog(log.id);
      notify('Log deleted');
      navigation.goBack();
    } catch (e) {
      const message = (e as Error).message;
      setFormError(message);
      notify(message, 'error');
    }
  };

  const exerciseNames = (exercises ?? []).map((item) => item.name);
  const exerciseOptions = exerciseNames.includes(exercise)
    ? exerciseNames
    : [...exerciseNames, exercise];
  const exerciseQuery = exerciseSearch.trim().toLowerCase();
  const filteredExercises = exerciseOptions.filter((name) =>
    !exerciseQuery || name.toLowerCase().includes(exerciseQuery)
  );
  const exactExerciseMatch = exerciseOptions.some(
    (name) => name.toLowerCase() === exerciseQuery
  );

  return (
    <Screen title={isEdit ? "Edit Log" : "Add Log"} scroll onBack={() => navigation.goBack()}>
      <PickerField
        label="Exercise"
        value={exercise}
        dropdown
        onPress={() => {
          setExerciseSearch("");
          setPickerOpen((open) => !open);
        }}
      />
      {pickerOpen ? (
        <View style={styles.options}>
          <Field
            value={exerciseSearch}
            onChangeText={setExerciseSearch}
            placeholder="search or add exercise"
            style={styles.searchField}
          />
          {filteredExercises.map((name) => (
            <Pressable
              key={name}
              style={styles.option}
              onPress={() => {
                setExercise(name);
                setPickerOpen(false);
              }}
            >
              <Txt style={styles.optionText}>{name}</Txt>
            </Pressable>
          ))}
          {exerciseQuery && !exactExerciseMatch ? (
            <Pressable
              style={styles.option}
              onPress={() => {
                setExercise(exerciseSearch.trim());
                setPickerOpen(false);
              }}
            >
              <Txt style={styles.optionText}>Use “{exerciseSearch.trim()}”</Txt>
            </Pressable>
          ) : null}
          {filteredExercises.length === 0 && (!exerciseQuery || exactExerciseMatch) ? (
            <Txt style={styles.noOptions}>No exercises found</Txt>
          ) : null}
        </View>
      ) : null}

      <PickerField
        label="Date"
        value={formatDate(date)}
        onPress={() => navigation.navigate("Calendar", { mode: "pick" })}
      />

      <Txt style={styles.sectionLabel}>Sets</Txt>
      {sets.map((s, i) => (
        <View key={i} style={styles.setRow}>
          <Txt style={styles.setName}>Set {i + 1}</Txt>
          <Field
            value={s.weight}
            onChangeText={(weight) => updateSet(i, { weight })}
            placeholder="lb"
            keyboardType="decimal-pad"
            style={styles.setField}
          />
          <Txt>x</Txt>
          <Field
            value={s.reps}
            onChangeText={(reps) => updateSet(i, { reps })}
            placeholder="reps"
            keyboardType="number-pad"
            style={styles.setField}
          />
          <Button label="X" variant="dark" size={22} style={styles.remove} disabled={sets.length === 1} onPress={() => removeSet(i)} />
        </View>
      ))}
      {setsError ? <Txt style={styles.error}>{setsError}</Txt> : null}
      <Button label="+ add set" variant="dark" onPress={addSet} style={styles.addSet} />

      <Field label="Notes" value={notes} onChangeText={setNotes} placeholder="notes (optional)" />

      {formError ? <Txt style={styles.error}>{formError}</Txt> : null}
      <Button label="Save" onPress={save} loading={busy} />
      {!isEdit ? (
        <Button
          label="Save & add another exercise"
          variant="dark"
          onPress={saveAndAddAnother}
          loading={busy}
          style={styles.addAnother}
        />
      ) : null}
      {isEdit ? (
        <Button
          label={confirmDelete ? "tap again to delete" : "Delete"}
          variant="red"
          onPress={remove}
          style={styles.delete}
        />
      ) : null}
      <Pressable style={styles.cancel} onPress={() => navigation.goBack()}>
        <Txt style={styles.cancelText}>cancel</Txt>
      </Pressable>

      {exercisesLoading ? (
        <View style={styles.loadingRow}>
          <ActivityIndicator size="small" color={colors.dark} />
          <Txt style={styles.loadingText}>Waking server and loading exercises...</Txt>
        </View>
      ) : null}
      {exercisesError ? (
        <Pressable style={styles.loadingRow} onPress={reloadExercises}>
          <Txt style={styles.errorText}>Could not load exercises. Tap to retry.</Txt>
        </Pressable>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  options: { backgroundColor: colors.light, marginTop: -12, marginBottom: 16 },
  searchField: { marginBottom: 0 },
  option: { padding: 14, borderBottomWidth: 2, borderBottomColor: colors.gray },
  optionText: { color: colors.dark },
  noOptions: { color: colors.dark, padding: 14, fontSize: 22 },
  sectionLabel: { fontSize: 24, marginBottom: 8 },
  setRow: { flexDirection: "row", alignItems: "center", gap: 10, marginBottom: 12 },
  setName: { width: 64 },
  setField: { flex: 1, marginBottom: 0 },
  remove: { minWidth: 50, paddingHorizontal: 0 },
  addSet: { marginBottom: 16 },
  error: { color: colors.red, fontSize: 22, marginBottom: 10 },
  delete: { marginTop: 12 },
  cancel: { alignSelf: "center", padding: 16 },
  cancelText: { color: colors.red, fontSize: 26 },
  addAnother: { marginTop: 12 },
  loadingRow: { flexDirection: "row", alignItems: "center", gap: 10, padding: 14, borderBottomWidth: 2, borderBottomColor: colors.gray },
  loadingText: { color: colors.dark, fontSize: 20, flex: 1 },
  errorText: { color: colors.red, fontSize: 20 },
});
