import { Pressable, ScrollView, StyleSheet, View } from "react-native";
import { useDataSource } from "../../data/DataSource";
import { formatDate } from "../../data/format";
import { useLoad } from "../../data/useLoad";
import { colors } from "../../theme";
import { Avatar, Button, CameraIcon, Divider, Screen, Status, Txt } from "../ui";

const LIFTS = [
  { label: "Bench", exercise: "Bench Press", key: "bench" },
  { label: "Squat", exercise: "Squat", key: "squat" },
  { label: "Deadlift", exercise: "Deadlift", key: "deadlift" },
] as const;

export default function Profile({ navigation, route }: any) {
  const { api, notify } = useDataSource();
  const userId: string | undefined = route.params?.userId;
  const { data: p, loading, error, reload } = useLoad(() => api.getProfile(userId), [api, userId]);

  const toggleFollow = async () => {
    if (!p) return;
    try {
      const result = await api.toggleFollow(p.userId);
      notify(result.isFollowing ? `You followed ${p.username}` : `You unfollowed ${p.username}`);
      reload();
    } catch (err) {
      notify((err as Error).message || 'Could not update follow status', 'error');
    }
  };

  const rows = p
    ? [
        ["User", p.bioTag],
        ["Sport", p.sport],
        ["Join date", formatDate(p.joinDateIso)],
      ]
    : [];

  return (
    <Screen banner={230} onBack={() => navigation.goBack()}>
      <Status loading={loading} error={error} empty={!p} />
      {p ? (
        <>
          <View style={styles.header}>
            {p.isMe ? (
              <Pressable onPress={() => navigation.navigate("EditProfile")} accessibilityLabel="Edit profile photo">
                <Avatar uri={p.avatarUri} size={140} />
                <View style={styles.badge}>
                  <CameraIcon size={22} />
                </View>
              </Pressable>
            ) : (
              <Avatar uri={p.avatarUri} size={140} />
            )}
            <Txt style={styles.name}>{p.username}</Txt>
          </View>

          <ScrollView style={styles.scroll} contentContainerStyle={styles.scrollContent}>
          <View style={styles.actions}>
            {p.isMe ? (
              <>
                <Button label="Messages" size={24} style={styles.action} onPress={() => navigation.navigate("Messages")} />
                <Button label="Edit profile" size={24} style={styles.action} onPress={() => navigation.navigate("EditProfile")} />
                <Button label="Settings" size={24} style={styles.action} onPress={() => navigation.navigate("Settings")} />
              </>
            ) : (
              <>
                <Button label={p.isFollowing ? "Unfollow" : "Follow"} style={styles.action} onPress={toggleFollow} />
                <Button
                  label="Message"
                  style={styles.action}
                  onPress={() => navigation.navigate("Chat", { userId: p.userId, username: p.username })}
                />
              </>
            )}
          </View>

          <Divider />
          {rows.map(([label, value]) => (
            <View key={label}>
              <View style={styles.infoRow}>
                <Txt>{label}:</Txt>
                <Txt style={styles.value}>{value}</Txt>
              </View>
              <Divider />
            </View>
          ))}

          <View style={styles.prs}>
            {LIFTS.map((lift) => (
              <Pressable
                key={lift.key}
                style={styles.pr}
                accessibilityLabel={`${lift.label} logs`}
                onPress={() => navigation.navigate("ExerciseLogs", { userId: p.userId, exercise: lift.exercise })}
              >
                <Txt style={styles.prLabel}>{lift.label}</Txt>
                <Txt style={styles.prValue}>{p.prs[lift.key]}</Txt>
              </Pressable>
            ))}
          </View>

          {p.isMe ? <Button label="+ add log" onPress={() => navigation.navigate("AddLog")} /> : null}
          </ScrollView>
        </>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { alignItems: "center", marginTop: -70 },
  scroll: { flex: 1 },
  scrollContent: { paddingBottom: 24 },
  name: { fontSize: 52, marginTop: 10 },
  actions: { flexDirection: "row", gap: 10, marginVertical: 20 },
  action: { flex: 1, paddingHorizontal: 4 },
  badge: {
    position: "absolute",
    right: 0,
    bottom: 0,
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.red,
    borderWidth: 3,
    borderColor: colors.dark,
    alignItems: "center",
    justifyContent: "center",
  },
  infoRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", height: 56 },
  value: { color: colors.red },
  prs: { flexDirection: "row", gap: 16, marginVertical: 24 },
  pr: { flex: 1, backgroundColor: colors.light, height: 100, alignItems: "center", justifyContent: "center" },
  prLabel: { color: colors.dark, fontSize: 26 },
  prValue: { color: colors.green, fontSize: 40 },
});