import { COLOR } from "@/constants/tokens";
import { Category } from "@/types/entities";
import { Feather } from "@expo/vector-icons";
import { useState } from "react";
import { Keyboard, Pressable, StyleSheet, View } from "react-native";
import ThemedText from "./ui/themed-text";

const GAP = 8;

export default function CategorySelect({ categories, value, onChange }: {
  categories: Category[];
  value: string;
  onChange: (id: string) => void;
}) {
  const [gridWidth, setGridWidth] = useState(0);
  const columns = gridWidth >= 300 ? 3 : 2;
  const tileWidth = gridWidth > 0 ? (gridWidth - GAP * (columns - 1)) / columns : "48%" as const;

  return (
    <View accessibilityRole="radiogroup" accessibilityLabel="Choose a category"
      style={styles.grid} onLayout={(event) => setGridWidth(event.nativeEvent.layout.width)}>
      {categories.map((category) => {
        const selected = category.id === value;
        return (
          <Pressable key={category.id} accessibilityRole="radio"
            accessibilityLabel={category.name} accessibilityState={{ checked: selected }}
            onPress={() => { Keyboard.dismiss(); onChange(category.id); }}
            style={({ pressed }) => [styles.tile, { width: tileWidth }, selected && styles.selected, pressed && styles.pressed]}>
            <View style={styles.marker}>
              <View style={[styles.dot, { backgroundColor: category.color }]} />
            </View>
            <ThemedText numberOfLines={2} style={styles.name}>{category.name}</ThemedText>
            {selected && <View style={styles.check}>
              <Feather name="check" size={14} color={COLOR.text} />
            </View>}
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: "row", flexWrap: "wrap", gap: GAP },
  tile: { minHeight: 88, paddingHorizontal: 10, paddingVertical: 12, borderRadius: 12,
    borderWidth: 1, borderColor: COLOR.border, backgroundColor: COLOR.bg,
    alignItems: "center", justifyContent: "center", gap: 8 },
  selected: { borderColor: COLOR.text, backgroundColor: COLOR.elevated },
  marker: { width: 28, height: 28, borderRadius: 9, backgroundColor: COLOR.elevated,
    alignItems: "center", justifyContent: "center" },
  dot: { width: 8, height: 8, borderRadius: 3 },
  name: { fontSize: 13, lineHeight: 18, textAlign: "center", fontWeight: "500", width: "100%" },
  check: { position: "absolute", top: 7, right: 7 },
  pressed: { opacity: 0.65 },
});
