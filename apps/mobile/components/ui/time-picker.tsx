import { COLOR } from "@/constants/tokens";
import { Feather } from "@expo/vector-icons";
import React, { useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { dialogStyles } from "./dialog-styles";
import WheelSheet, { Wheel } from "./wheel-sheet";
import ThemedText from "./themed-text";

interface TimePickerProps {
  value: Date;
  label: string;
  open: boolean;
  onToggle: () => void;
}

const pad = (value: number) => String(value).padStart(2, "0");

export default function TimePicker({ value, label, open, onToggle }: TimePickerProps) {
  const time = `${pad(value.getHours())}:${pad(value.getMinutes())}`;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`Choose ${label}, ${time}`}
      accessibilityState={{ expanded: open }} onPress={onToggle}
      style={({ pressed }) => [styles.trigger, open && styles.active, pressed && styles.pressed]}>
      <Feather name="clock" size={17} color={open ? COLOR.text : COLOR.muted} />
      <ThemedText numberOfLines={1} style={styles.triggerText}>{time}</ThemedText>
      <Feather name={open ? "chevron-up" : "chevron-down"} size={14} color={COLOR.muted} />
    </Pressable>
  );
}

const hours = Array.from({ length: 24 }, (_, i) => pad(i));
const minutes = Array.from({ length: 60 }, (_, i) => pad(i));

export function TimeWheelSheet({ value, onChange, onClose }: {
  value: Date;
  onChange: (date: Date) => void;
  onClose: () => void;
}) {
  const [hour, setHour] = useState(value.getHours());
  const [minute, setMinute] = useState(value.getMinutes());
  const [reset, setReset] = useState(0);

  const useCurrentTime = () => {
    const now = new Date();
    setHour(now.getHours());
    setMinute(now.getMinutes());
    // Recenter both lists at their new initial indices.
    setReset(previous => previous + 1);
  };

  const apply = () => {
    const next = new Date(value);
    next.setHours(hour, minute, 0, 0);
    onChange(next);
  };

  return (
    <WheelSheet label="time" onClose={onClose} onApply={apply} toolbarAction={
      <Pressable accessibilityRole="button" accessibilityLabel="Use current time" onPress={useCurrentTime} style={styles.now}>
        <ThemedText>Now</ThemedText>
      </Pressable>
    }>
      <View key={reset} style={styles.wheels}>
        <Wheel label="Hours" items={hours} index={hour} onSelect={setHour} flex={1} />
        <ThemedText accessible={false} style={styles.colon}>:</ThemedText>
        <Wheel label="Minutes" items={minutes} index={minute} onSelect={setMinute} flex={1} />
      </View>
    </WheelSheet>
  );
}

const styles = StyleSheet.create({
  trigger: { ...dialogStyles.input, minHeight: 48, flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 10 },
  triggerText: { flex: 1, fontSize: 14, fontWeight: "600", fontVariant: ["tabular-nums"] },
  active: { backgroundColor: COLOR.elevated },
  pressed: { opacity: 0.55 },
  now: { minHeight: 44, paddingHorizontal: 16, justifyContent: "center" },
  wheels: { flexDirection: "row", width: "100%", maxWidth: 240, marginHorizontal: "auto" },
  colon: { alignSelf: "center", fontSize: 22, fontWeight: "600" },
});
