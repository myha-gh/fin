import { COLOR } from "@/constants/tokens";
import { Feather } from "@expo/vector-icons";
import React, { useMemo, useState } from "react";
import { Keyboard, Pressable, StyleSheet, View, ViewStyle } from "react-native";
import DateWheelSheet from "./date-wheel-sheet";
import { dialogStyles } from "./dialog-styles";
import ThemedText from "./themed-text";
import TimePicker, { TimePickerPanel } from "./time-picker";

interface DatePickerAndTimePickerProps {
  value: Date | string;
  onChange: (date: Date) => void;
  dateLabel?: string;
  timeLabel?: string;
  style?: ViewStyle;
}

function parseDate(value: Date | string) {
  const parsed = value instanceof Date ? value : new Date(value);
  return Number.isNaN(parsed.getTime()) ? undefined : parsed;
}

function sameDay(a: Date, b: Date) {
  return a.getFullYear() === b.getFullYear()
    && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
}

export default function DatePickerAndTimePicker({
  value, onChange, dateLabel = "Date", timeLabel = "Time", style,
}: DatePickerAndTimePickerProps) {
  const controlledDate = useMemo(() => parseDate(value), [value]);
  const [fallbackDate, setFallbackDate] = useState(() => new Date());
  const selectedDate = controlledDate ?? fallbackDate;
  const [mode, setMode] = useState<"date" | "time" | null>(null);
  const [compact, setCompact] = useState(false);
  const today = new Date();
  const open = mode === "date";
  const updateDate = (date: Date) => {
    setFallbackDate(date);
    onChange(date);
    setMode(null);
  };
  const toggle = (nextMode: "date" | "time") => {
    Keyboard.dismiss();
    if (mode === nextMode) { setMode(null); return; }
    setMode(nextMode);
  };
  const relativeDate = sameDay(selectedDate, today) ? "Today" : selectedDate.toLocaleDateString(undefined, { month: "short", day: "numeric", ...(selectedDate.getFullYear() !== today.getFullYear() && { year: "numeric" }) });

  return (
    <View style={[styles.container, style]} onLayout={({ nativeEvent }) => setCompact(nativeEvent.layout.width < 280)}>
      <View style={[styles.row, compact && styles.stackedRow]}>
        <View style={[styles.dateField, compact && styles.stackedField]}>
          <ThemedText style={dialogStyles.label}>{dateLabel}</ThemedText>
          <Pressable accessibilityRole="button"
            accessibilityLabel={`Choose date, ${selectedDate.toLocaleDateString(undefined, { dateStyle: "full" })}`}
            accessibilityState={{ expanded: open }} onPress={() => toggle("date")}
            style={({ pressed }) => [styles.input, open && styles.activeInput, pressed && styles.pressed]}>
            <Feather name="calendar" size={17} color={open ? COLOR.text : COLOR.muted} />
            <ThemedText numberOfLines={1} style={styles.dateText}>{relativeDate}</ThemedText>
            <Feather name={open ? "chevron-up" : "chevron-down"} size={14} color={COLOR.muted} />
          </Pressable>
        </View>
        <View style={[styles.timeField, compact && styles.stackedField]}>
          <ThemedText style={dialogStyles.label}>{timeLabel}</ThemedText>
          <TimePicker value={selectedDate} label={timeLabel} open={mode === "time"} onToggle={() => toggle("time")} />
        </View>
      </View>
      {mode === "time" && <TimePickerPanel value={selectedDate} onChange={updateDate} onClose={() => setMode(null)} />}
      {open && <DateWheelSheet value={selectedDate} onChange={updateDate} onClose={() => setMode(null)} />}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { width: "100%", gap: 12 },
  row: { flexDirection: "row", gap: 10 },
  stackedRow: { flexDirection: "column" },
  stackedField: { flexGrow: 0, flexShrink: 0, flexBasis: "auto" },
  dateField: { flex: 1.2, minWidth: 0, gap: 8 },
  timeField: { flex: 1, minWidth: 0, gap: 8 },
  input: { ...dialogStyles.input, flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 12, minHeight: 48 },
  activeInput: { backgroundColor: COLOR.elevated },
  dateText: { flex: 1, fontSize: 14, fontWeight: "600" },
  pressed: { opacity: 0.55 },
});
