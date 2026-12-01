import { useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { useDataSource } from "../../data/DataSource";
import { relativeTime } from "../../data/format";
import { Conversation } from "../../data/types";
import { useLoad } from "../../data/useLoad";
import { colors } from "../../theme";
import { Avatar, BannerButton, Divider, Field, Screen, Status, Txt } from "../ui";

function ConversationRow({ c, onPress }: { c: Conversation; onPress: () => void }) {
  return (
    <View>
      <Pressable style={styles.row} onPress={onPress} accessibilityLabel={`Chat with ${c.username}`}>
        <Avatar uri={c.avatarUri} size={60} />
        <View style={styles.middle}>
          <Txt style={styles.name}>{c.username}</Txt>
          <Txt numberOfLines={1} style={styles.preview}>
            {c.lastMessage}
          </Txt>
        </View>
        <View style={styles.right}>
          <Txt style={styles.time}>{relativeTime(c.lastAtIso)}</Txt>
          {c.unread > 0 ? (
            <View style={styles.badge}>
              <Txt style={styles.badgeText}>{c.unread}</Txt>
            </View>
          ) : null}
        </View>
      </Pressable>
      <Divider />
    </View>
  );
}

export default function Messages({ navigation }: any) {
  const { api } = useDataSource();
  const [q, setQ] = useState("");
  const { data, loading, error } = useLoad(() => api.getConversations(), [api]);
  const shown = (data ?? []).filter((c) => c.username.toLowerCase().includes(q.trim().toLowerCase()));

  return (
    <Screen
      title="Messages"
      scroll
      onBack={() => navigation.goBack()}
      right={<BannerButton label="+ new" onPress={() => navigation.navigate("Explore", { tab: "USERS" })} />}
    >
      <Field value={q} onChangeText={setQ} placeholder="search users" />
      <Status loading={loading} error={error} empty={shown.length === 0} emptyText="no conversations yet" />
      {shown.map((c) => (
        <ConversationRow
          key={c.userId}
          c={c}
          onPress={() => navigation.navigate("Chat", { userId: c.userId, username: c.username })}
        />
      ))}
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: 14, height: 96 },
  middle: { flex: 1 },
  name: { fontSize: 32 },
  preview: { color: colors.gray, fontSize: 22 },
  right: { alignItems: "flex-end", gap: 6 },
  time: { color: colors.gray, fontSize: 22 },
  badge: { backgroundColor: colors.red, minWidth: 28, height: 28, borderRadius: 14, alignItems: "center", justifyContent: "center" },
  badgeText: { fontSize: 20 },
});
