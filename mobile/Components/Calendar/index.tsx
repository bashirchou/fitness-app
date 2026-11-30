import { useMemo, useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { useDataSource } from "../../data/DataSource";
import { formatDate, monthName, monthRange, toIso, todayIso } from "../../data/format";
import { useLoad } from "../../data/useLoad";
import { colors } from "../../theme";
import { Button, Screen, Status, Triangle, Txt } from "../ui";

const WEEKDAYS = ["S", "M", "T", "W", "T", "F", "S"];

// Route params: mode ("pick" returns the tapped day to Add Log instead of listing its logs).
export default function Calendar({ navigation, route }: any) {
  const { api } = useDataSource();
  const pick = route.params?.mode === "pick";
  const today = todayIso();
  const now = new Date();

  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth());
  const [selected, setSelected] = useState(today);

  const { from, to } = monthRange(year, month);
  const { data, loading, error } = useLoad(() => api.getLogs({ from, to }), [api, from, to]);
  const logs = data ?? [];
  const logged = useMemo(() => new Set((data ?? []).map((l) => l.dateIso)), [data]);
  const dayLogs = logs.filter((l) => l.dateIso === selected);

  const changeMonth = (delta: number) => {
    const d = new Date(year, month + delta, 1);
    setYear(d.getFullYear());
    setMonth(d.getMonth());
  };

  // Leading blanks so day 1 lands on its weekday (weeks start on Sunday). Only changes with the month.
  const weeks = useMemo(() => {
    const cells: (number | null)[] = [
      ...Array(new Date(year, month, 1).getDay()).fill(null),
      ...Array.from({ length: new Date(year, month + 1, 0).getDate() }, (_, i) => i + 1),
    ];
    while (cells.length % 7 !== 0) cells.push(null);
    return Array.from({ length: cells.length / 7 }, (_, w) => cells.slice(w * 7, w * 7 + 7));
  }, [year, month]);

  const onDayPress = (day: number) => {
    const iso = toIso(year, month, day);
    if (pick) navigation.popTo("AddLog", { date: iso }, { merge: true });
    else setSelected(iso);
  };

  return (
    <Screen
      title={pick ? "Pick Date" : "Calendar"}
      scroll
      onBack={() => navigation.goBack()}
      footer={
        pick ? undefined : (
          <Button label="+ add log for this day" style={styles.add} onPress={() => navigation.navigate("AddLog", { date: selected })} />
        )
      }
    >
      <View style={styles.monthRow}>
        <Pressable hitSlop={16} onPress={() => changeMonth(-1)} accessibilityLabel="Previous month">
          <Triangle dir="left" size={14} />
        </Pressable>
        <Txt style={styles.month}>
          {monthName(month)} {year}
        </Txt>
        <Pressable hitSlop={16} onPress={() => changeMonth(1)} accessibilityLabel="Next month">
          <Triangle dir="right" size={14} />
        </Pressable>
      </View>

      <View style={styles.week}>
        {WEEKDAYS.map((d, i) => (
          <Txt key={i} style={styles.weekday}>
            {d}
          </Txt>
        ))}
      </View>

      {weeks.map((week, w) => (
        <View key={w} style={styles.week}>
          {week.map((day, i) => {
            if (!day) return <View key={i} style={styles.cell} />;
            const iso = toIso(year, month, day);
            const isSelected = !pick && iso === selected;
            return (
              <Pressable
                key={i}
                accessibilityLabel={iso}
                onPress={() => onDayPress(day)}
                style={[
                  styles.cell,
                  styles.day,
                  logged.has(iso) && styles.logged,
                  isSelected && styles.selected,
                  iso === today && styles.today,
                ]}
              >
                <Txt style={styles.dayText}>{day}</Txt>
              </Pressable>
            );
          })}
        </View>
      ))}

      <Status loading={loading} error={error} />
      <Txt style={styles.legend}>red = workout logged</Txt>

      {pick ? null : (
        <View style={styles.dayList}>
          <Txt style={styles.dayTitle}>{formatDate(selected)}</Txt>
          {dayLogs.length === 0 && !loading ? <Txt style={styles.legend}>no logs this day</Txt> : null}
          {dayLogs.map((l) => (
            <View key={l.id} style={styles.dayRow}>
              <Txt>{l.exerciseName}</Txt>
              <Button
                label="open"
                style={styles.open}
                onPress={() => navigation.navigate("ExerciseLogs", { date: selected, exercise: l.exerciseName })}
              />
            </View>
          ))}
        </View>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  monthRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 24, marginBottom: 12 },
  month: { fontSize: 36 },
  week: { flexDirection: "row" },
  weekday: { flex: 1, textAlign: "center", color: colors.gray, fontSize: 24, marginBottom: 6 },
  cell: { flex: 1, height: 46, margin: 3 },
  day: { alignItems: "center", justifyContent: "center", borderWidth: 2, borderColor: colors.dark },
  logged: { backgroundColor: colors.banner, borderColor: colors.banner },
  selected: { backgroundColor: colors.red, borderColor: colors.white, borderWidth: 3 },
  today: { borderColor: colors.white, borderWidth: 3 },
  dayText: { fontSize: 26 },
  legend: { color: colors.gray, fontSize: 22, marginTop: 8 },
  dayList: { marginTop: 12, borderTopWidth: 3, borderTopColor: colors.divider, paddingTop: 12 },
  dayTitle: { color: colors.red, fontSize: 30, marginBottom: 8 },
  dayRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 10 },
  open: { minWidth: 110, minHeight: 46 },
  add: { marginVertical: 18 },
});
