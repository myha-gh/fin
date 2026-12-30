import { COLOR } from "@/constants/tokens";
import { LinearGradient } from "expo-linear-gradient";
import React, { useRef, useState } from "react";
import { FlatList, Modal, Platform, Pressable, StyleSheet, View, ViewStyle } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import ThemedText from "./themed-text";

const ROW = 40;
const months = Array.from({ length: 12 }, (_, i) =>
  new Date(2024, i, 1).toLocaleDateString(undefined, { month: "long" }));
const years = Array.from({ length: 9000 }, (_, i) => String(1000 + i));
const days = Array.from({ length: 31 }, (_, i) => String(i + 1));

// FlatList's snapToInterval is native-only.
const webSnap = Platform.OS === "web" ? { scrollSnapType: "y mandatory" } as ViewStyle : undefined;
const webRow = Platform.OS === "web" ? { scrollSnapAlign: "center" } as ViewStyle : undefined;

function Wheel({ label, items, index, onSelect, flex }: {
  label: string;
  items: string[];
  index: number;
  onSelect: (index: number) => void;
  flex: number;
}) {
  const list = useRef<FlatList<string>>(null);
  const [initialIndex] = useState(index);
  const select = (next: number) => {
    if (next < 0 || next >= items.length) return;
    list.current?.scrollToOffset({ offset: next * ROW, animated: false });
    onSelect(next);
  };
  return (
    <View style={{ flex }} accessible accessibilityRole="adjustable" accessibilityLabel={label}
      accessibilityValue={{ text: items[index] }}
      accessibilityActions={[{ name: "increment" }, { name: "decrement" }]}
      onAccessibilityAction={({ nativeEvent }) => select(index + (nativeEvent.actionName === "increment" ? 1 : -1))}>
      <FlatList
        ref={list}
        data={items}
        style={webSnap}
        contentContainerStyle={styles.padding}
        initialScrollIndex={initialIndex}
        getItemLayout={(_, i) => ({ length: ROW, offset: i * ROW, index: i })}
        showsVerticalScrollIndicator={false}
        snapToInterval={ROW}
        decelerationRate="fast"
        bounces={false}
        scrollEventThrottle={16}
        onScroll={({ nativeEvent }) => {
          const next = Math.max(0, Math.min(items.length - 1, Math.round(nativeEvent.contentOffset.y / ROW)));
          if (next !== index) onSelect(next);
        }}
        renderItem={({ item, index: i }) => (
          <Pressable accessible={false} style={[styles.item, webRow]} onPress={() => select(i)}>
            <ThemedText numberOfLines={1} adjustsFontSizeToFit maxFontSizeMultiplier={1.3}
              style={[styles.text, i !== index && styles.muted]}>{item}</ThemedText>
          </Pressable>
        )}
      />
    </View>
  );
}

export default function DateWheelSheet({ value, onChange, onClose }: {
  value: Date;
  onChange: (date: Date) => void;
  onClose: () => void;
}) {
  const { bottom } = useSafeAreaInsets();
  const [year, setYear] = useState(value.getFullYear());
  const [month, setMonth] = useState(value.getMonth());
  const [day, setDay] = useState(value.getDate());
  const count = new Date(year, month + 1, 0).getDate();
  const selectedDay = Math.min(day, count);
  const apply = () => {
    const next = new Date(value);
    next.setFullYear(year, month, selectedDay);
    onChange(next);
  };

  return (
    <Modal transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.overlay}>
        <Pressable style={StyleSheet.absoluteFill} accessibilityRole="button" accessibilityLabel="Dismiss date picker" onPress={onClose} />
        <View accessibilityViewIsModal style={[styles.sheet, { paddingBottom: Math.max(bottom, 16) }]}>
          <View style={styles.toolbar}>
            <Pressable accessibilityRole="button" onPress={onClose} style={styles.action}>
              <ThemedText style={styles.cancel}>Cancel</ThemedText>
            </Pressable>
            <Pressable accessibilityRole="button" accessibilityLabel="Done, apply date" onPress={apply} style={styles.action}>
              <ThemedText style={styles.done}>Done</ThemedText>
            </Pressable>
          </View>
          <View style={styles.wheels}>
            <View pointerEvents="none" style={styles.highlight} />
            <Wheel label="Month" items={months} index={month} onSelect={setMonth} flex={2} />
            <Wheel key={count} label="Day" items={days.slice(0, count)} index={selectedDay - 1} onSelect={i => setDay(i + 1)} flex={1} />
            <Wheel label="Year" items={years} index={year - 1000} onSelect={i => setYear(i + 1000)} flex={1.3} />
            <LinearGradient pointerEvents="none" style={StyleSheet.absoluteFill}
              colors={[COLOR.surface, "#10101000", "#10101000", COLOR.surface]} locations={[0, 0.4, 0.6, 1]} />
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, justifyContent: "flex-end", backgroundColor: "rgba(0,0,0,0.6)" },
  sheet: { backgroundColor: COLOR.surface, borderTopWidth: StyleSheet.hairlineWidth, borderColor: COLOR.border },
  toolbar: { flexDirection: "row", justifyContent: "space-between", paddingHorizontal: 6 },
  action: { paddingHorizontal: 14, minHeight: 54, justifyContent: "center" },
  cancel: { fontSize: 16, color: COLOR.secondary },
  done: { fontSize: 16, fontWeight: "600" },
  wheels: { height: ROW * 5, flexDirection: "row", paddingHorizontal: 16 },
  highlight: { position: "absolute", top: ROW * 2, height: ROW, left: 10, right: 10, borderRadius: 9, backgroundColor: COLOR.border },
  padding: { paddingVertical: ROW * 2 },
  item: { height: ROW, justifyContent: "center", alignItems: "center" },
  text: { fontSize: 22, fontVariant: ["tabular-nums"] },
  muted: { color: COLOR.secondary },
});
