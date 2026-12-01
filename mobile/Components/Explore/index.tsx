import { useState } from "react";
import { StyleSheet, View } from "react-native";
import { useDataSource } from "../../data/DataSource";
import { formatDate, formatSet } from "../../data/format";
import { LogEntry } from "../../data/types";
import { useDebounced } from "../../data/useDebounced";
import { useLoad } from "../../data/useLoad";
import { colors } from "../../theme";
import { Avatar, Button, Field, Screen, SegmentedControl, Status, Txt } from "../ui";

function FeedCard({ log, onOpenProfile }: { log: LogEntry; onOpenProfile: () => void }) {
  const top = log.sets.reduce((best, s) => (s.weight > best.weight ? s : best), log.sets[0]);
  return (
    <View style={styles.card}>
      <View style={styles.cardTop}>
        <Avatar size={48} />
        <Txt style={styles.cardName}>{log.username}</Txt>
        <Txt style={styles.cardDate}>{formatDate(log.dateIso)}</Txt>
      </View>
      <View style={styles.cardBottom}>
        <Txt style={styles.cardText}>
          {log.exerciseName} {top ? formatSet(top.weight, top.reps) : ""}
        </Txt>
        <Button label="profile" variant="dark" size={22} style={styles.profileBtn} onPress={onOpenProfile} />
      </View>
    </View>
  );
}

function FeedTab({ navigation }: { navigation: any }) {
  const { api } = useDataSource();
  const [page, setPage] = useState(1);
  const { data, loading, error } = useLoad(() => api.getFeed(page), [api, page]);
  const items = data?.items ?? [];
  const pageCount = data?.pageCount ?? 1;

  return (
    <>
      <Status loading={loading} error={error} empty={items.length === 0} emptyText="no logs from other lifters yet" />
      {items.map((log) => (
        <FeedCard key={log.id} log={log} onOpenProfile={() => navigation.navigate("Profile", { userId: log.userId })} />
      ))}
      {pageCount > 1 ? (
        <View style={styles.pager}>
          <Button label="prev" disabled={page <= 1} onPress={() => setPage((p) => p - 1)} style={styles.pagerBtn} />
          <Txt>
            {page} / {pageCount}
          </Txt>
          <Button label="next" disabled={page >= pageCount} onPress={() => setPage((p) => p + 1)} style={styles.pagerBtn} />
        </View>
      ) : null}
    </>
  );
}

function UsersTab({ navigation }: { navigation: any }) {
  const { api } = useDataSource();
  const [q, setQ] = useState("");
  const search = useDebounced(q);
  const { data, loading, error } = useLoad(() => api.searchUsers(search), [api, search]);
  const users = data ?? [];

  return (
    <>
      <Field value={q} onChangeText={setQ} placeholder="search lifters" />
      <Status loading={loading} error={error} empty={users.length === 0} emptyText="no lifters found" />
      {users.map((u) => (
        <View key={u.userId} style={styles.userRow}>
          <Avatar uri={u.avatarUri} size={52} />
          <View style={styles.userText}>
            <Txt style={styles.cardName}>{u.username}</Txt>
            <Txt style={styles.sport}>{u.sport}</Txt>
          </View>
          <Button label="profile" style={styles.profileBtn} size={22} onPress={() => navigation.navigate("Profile", { userId: u.userId })} />
        </View>
      ))}
    </>
  );
}

// Route params: tab ("FEED" | "USERS").
export default function Explore({ navigation, route }: any) {
  const [tab, setTab] = useState<string>(route.params?.tab === "USERS" ? "USERS" : "FEED");

  return (
    <Screen title="Explore" scroll onBack={() => navigation.goBack()}>
      <View style={styles.tabs}>
        <SegmentedControl options={["FEED", "USERS"]} selected={tab} onSelect={setTab} />
      </View>
      {tab === "FEED" ? <FeedTab navigation={navigation} /> : <UsersTab navigation={navigation} />}
    </Screen>
  );
}

const styles = StyleSheet.create({
  tabs: { marginBottom: 16 },
  card: { backgroundColor: colors.light, padding: 14, marginBottom: 12 },
  cardTop: { flexDirection: "row", alignItems: "center", gap: 12 },
  cardName: { flex: 1, fontSize: 30 },
  cardDate: { color: colors.red, fontSize: 22 },
  cardBottom: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: 10 },
  cardText: { color: colors.dark, fontSize: 28 },
  profileBtn: { minHeight: 44, minWidth: 100 },
  pager: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: 8 },
  pagerBtn: { minWidth: 100 },
  userRow: { flexDirection: "row", alignItems: "center", gap: 14, marginBottom: 14 },
  userText: { flex: 1 },
  sport: { color: colors.gray, fontSize: 22 },
});
