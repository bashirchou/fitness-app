import { useEffect, useState } from "react";
import { StyleSheet, View } from "react-native";
import { useDataSource } from "../../data/DataSource";
import { formatDate } from "../../data/format";
import { LOG_FILTERS } from "../../data/types";
import { useLoad } from "../../data/useLoad";
import { colors } from "../../theme";
import { BannerButton, BottomNav, Button, Divider, FilterChips, Screen, Status, Txt } from "../ui";

export default function Logs({ navigation }: any) {
  const { api } = useDataSource();
  const [label, setLabel] = useState("ALL");
  const [page, setPage] = useState(1);
  const filter = LOG_FILTERS.find((f) => f.label === label) ?? LOG_FILTERS[0];

  const { data, loading, error } = useLoad(
    () => api.getLogDates({ exercise: filter.exercise, page }),
    [api, filter.exercise, page]
  );
  const items = data?.items ?? [];
  const pageCount = data?.pageCount ?? 1;

  // e.g. the last log on the final page was deleted
  useEffect(() => {
    if (data && page > data.pageCount) setPage(data.pageCount);
  }, [data, page]);

  const selectFilter = (next: string) => {
    setLabel(next);
    setPage(1);
  };

  return (
    <Screen
      title="Logs"
      scroll
      onBack={() => navigation.goBack()}
      right={<BannerButton label="+ new" onPress={() => navigation.navigate("AddLog")} />}
      footer={
        <BottomNav
          pageLabel={`${page} / ${pageCount}`}
          onCalendarPress={() => navigation.navigate("Calendar")}
          onPrev={() => setPage((p) => Math.max(1, p - 1))}
          onNext={() => setPage((p) => Math.min(pageCount, p + 1))}
          prevDisabled={page <= 1}
          nextDisabled={page >= pageCount}
        />
      }
    >
      <FilterChips
        options={LOG_FILTERS.map((f) => f.label)}
        selected={label}
        onSelect={selectFilter}
      />
      <Txt style={styles.caption}>
        showing: {filter.exercise ? filter.exercise.toLowerCase() : "all"}
      </Txt>

      <Status loading={loading} error={error} empty={items.length === 0} emptyText="no logs yet" />

      {items.map((date) => (
        <View key={date}>
          <View style={styles.row}>
            <Txt style={styles.date}>{formatDate(date)}</Txt>
            <Button
              label="open"
              style={styles.open}
              onPress={() => navigation.navigate("ExerciseLogs", { date, exercise: filter.exercise })}
            />
          </View>
          <Divider />
        </View>
      ))}
    </Screen>
  );
}

const styles = StyleSheet.create({
  caption: { color: colors.gray, fontSize: 22, marginTop: 12, marginBottom: 8 },
  row: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", height: 74 },
  date: { color: colors.red, fontSize: 30 },
  open: { minWidth: 110 },
});