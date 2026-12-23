import { useMemo, useState } from "react";
import { StyleSheet, View } from "react-native";
import { colors } from "../../theme";
import { Button, Field, Screen, Txt } from "../ui";

const round = (value: number) => Math.round(value * 10) / 10;

export default function OneRepMax({ navigation }: any) {
  const [weight, setWeight] = useState("225");
  const [reps, setReps] = useState("5");
  const [unit, setUnit] = useState<"lb" | "kg">("lb");

  const result = useMemo(() => {
    const lifted = Number(weight);
    const repetitions = Number(reps);
    if (!Number.isFinite(lifted) || lifted <= 0 || !Number.isInteger(repetitions) || repetitions < 1 || repetitions > 12) return null;

    const epley = repetitions === 1 ? lifted : lifted * (1 + repetitions / 30);
    const brzycki = repetitions === 1 ? lifted : lifted * (36 / (37 - repetitions));
    const estimate = repetitions === 1 ? lifted : (epley + brzycki) / 2;

    return round(estimate);
  }, [weight, reps]);

  return <Screen title="1 Rep Max" onBack={() => navigation.goBack()} scroll>
    <View style={styles.unitRow}>
      <Button label="lb" variant={unit === "lb" ? "red" : "light"} style={styles.unitButton} onPress={() => setUnit("lb")} />
      <Button label="kg" variant={unit === "kg" ? "red" : "light"} style={styles.unitButton} onPress={() => setUnit("kg")} />
    </View>

    <Field label="Weight" value={weight} onChangeText={setWeight} keyboardType="decimal-pad" />
    <Field label="Repetitions" value={reps} onChangeText={setReps} keyboardType="number-pad" />

    {result !== null ? <>
      <View style={styles.result}>
        <Txt style={styles.resultLabel}>Estimated 1RM</Txt>
        <Txt style={styles.resultValue}>{result} {unit}</Txt>
      </View>

      <View style={styles.percentages}>
        {[95, 90, 85, 80, 75, 70].map((percent) => <View key={percent} style={styles.percentCard}>
          <Txt style={styles.percentLabel}>{percent}%</Txt>
          <Txt style={styles.percentValue}>{round(result * percent / 100)} {unit}</Txt>
        </View>)}
      </View>

      <Txt style={styles.note}>Uses the average of Epley and Brzycki estimates. Accuracy is highest with 1–10 reps taken close to failure.</Txt>
    </> : <Txt style={styles.error}>Enter a positive weight and 1–12 reps.</Txt>}
  </Screen>;
}

const styles = StyleSheet.create({
  unitRow: { flexDirection: "row", gap: 10, marginTop: 24, marginBottom: 20 },
  unitButton: { flex: 1 },
  result: { alignItems: "center", marginTop: 18, padding: 18, borderWidth: 2, borderColor: colors.white, borderRadius: 8, backgroundColor: colors.red },
  resultLabel: { fontSize: 22 },
  resultValue: { fontSize: 42 },
  percentages: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 12 },
  percentCard: { width: "31.5%", alignItems: "center", paddingVertical: 10, borderRadius: 6, backgroundColor: colors.gray },
  percentLabel: { fontSize: 20 },
  percentValue: { fontSize: 21 },
  note: { color: colors.gray, textAlign: "center", marginTop: 14, fontSize: 18 },
  error: { color: colors.red, textAlign: "center", marginTop: 18, fontSize: 20 },
});
