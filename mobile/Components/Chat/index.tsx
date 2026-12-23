import { useEffect, useRef, useState } from "react";
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from "react-native";
import { useDataSource } from "../../data/DataSource";
import { clockTime } from "../../data/format";
import { connectRealtime } from "../../data/realtime";
import { Message } from "../../data/types";
import { useLoad } from "../../data/useLoad";
import { colors } from "../../theme";
import { Button, Field, Screen, Status, Txt } from "../ui";

function ChatBubble({ m }: { m: Message }) {
  return (
    <View style={[styles.bubbleWrap, m.fromMe ? styles.mine : styles.theirs]}>
      <View style={[styles.bubble, { backgroundColor: m.fromMe ? colors.red : colors.light }]}>
        <Txt style={[styles.body, { color: m.fromMe ? colors.white : colors.dark }]}>{m.body}</Txt>
      </View>
      <Txt style={styles.time}>{clockTime(m.createdAtIso)}</Txt>
    </View>
  );
}

// Route params: userId, username.
export default function Chat({ navigation, route }: any) {
  const { api, apiUrl, session, notify } = useDataSource();
  const { userId, username } = route.params;
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState<string | undefined>();
  const scroller = useRef<ScrollView>(null);

  const { data, loading, error, reload } = useLoad(() => api.getMessages(userId), [api, userId]);
  const messages = data ?? [];

  const send = async () => {
    const body = text.trim();
    if (!body || sending) return;
    setSending(true);
    setSendError(undefined);
    try {
      await api.sendMessage(userId, body);
      setText("");
      notify("Message sent");
      reload();
    } catch (e) {
      const message = (e as Error).message;
      setSendError(message);
      notify(message, "error");
    } finally {
      setSending(false);
    }
  };

  useEffect(() => {
    if (!session?.token) return;

    const stop = connectRealtime(apiUrl, session.token, (event) => {
      if (event.conversationUserId !== userId) return;
      reload();
      setTimeout(() => scroller.current?.scrollToEnd({ animated: true }), 100);
    });

    return stop;
  }, [apiUrl, session?.token, userId, reload]);

  return (
    <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <Screen
        title={username}
        onBack={() => navigation.goBack()}
        footer={
          <View style={styles.inputBar}>
            <Field value={text} onChangeText={setText} placeholder="message..." style={styles.input} />
            <Button label="send" variant="red" onPress={send} loading={sending} style={styles.send} />
          </View>
        }
      >
        <ScrollView
          ref={scroller}
          style={styles.flex}
          onContentSizeChange={() => scroller.current?.scrollToEnd({ animated: false })}
        >
          <Status loading={loading} error={error} empty={messages.length === 0} emptyText="say hi" />
          {messages.map((m) => (
            <ChatBubble key={m.id} m={m} />
          ))}
        </ScrollView>
        {sendError ? <Txt style={styles.sendError}>{sendError}</Txt> : null}
      </Screen>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  bubbleWrap: { marginBottom: 14, maxWidth: "80%" },
  mine: { alignSelf: "flex-end", alignItems: "flex-end" },
  theirs: { alignSelf: "flex-start", alignItems: "flex-start" },
  bubble: { paddingHorizontal: 16, paddingVertical: 10 },
  body: { fontSize: 26 },
  time: { color: colors.gray, fontSize: 18, marginTop: 2 },
  inputBar: { flexDirection: "row", gap: 12, alignItems: "center", paddingVertical: 16 },
  input: { flex: 1, marginBottom: 0 },
  send: { minWidth: 96 },
  sendError: { color: colors.red, fontSize: 22, textAlign: "center" },
});
