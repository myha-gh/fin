import { Feather } from "@expo/vector-icons";
import { useState } from "react";
import { Pressable, View } from "react-native";
import { COLOR } from "@/constants/tokens";
import { styles } from "@/screens/main-styles";
import type { Category } from "@/types/entities";
import ThemedText from "./ui/themed-text";

const CATEGORY_COLUMNS = 4;
const CATEGORY_GAP = 8;

/** A 4-column grid of category tiles followed by one action tile ("More" or "New"). */
export default function CategoryGrid({ categories, onPress, onLongPress, action }: {
  categories: Category[];
  onPress: (category: Category) => void;
  onLongPress: (category: Category) => void;
  action: { icon: keyof typeof Feather.glyphMap; label: string; accessibilityLabel: string; onPress: () => void };
}) {
  const [gridWidth, setGridWidth] = useState(0);
  const width = gridWidth > 0
    ? (gridWidth - (CATEGORY_COLUMNS - 1) * CATEGORY_GAP) / CATEGORY_COLUMNS
    : "23%" as const;

  return (
    <View style={styles.categoryGrid} onLayout={(event) => setGridWidth(event.nativeEvent.layout.width)}>
      {categories.map((category) => (
        <Pressable key={category.id} accessibilityRole="button"
          accessibilityLabel={`Add expense to ${category.name}${category.favoriteAt ? ", favourite" : ""}`}
          accessibilityHint="Long press to favourite or edit"
          accessibilityActions={[{ name: "longpress", label: "Favourite or edit" }]}
          onAccessibilityAction={() => onLongPress(category)}
          onPress={() => onPress(category)}
          onLongPress={() => onLongPress(category)}
          style={({ pressed }) => [styles.category, { width }, pressed && styles.categoryPressed]}>
          <View style={styles.categoryMarker}>
            <View style={[styles.categoryDot, { backgroundColor: category.color }]} />
            {category.favoriteAt && (
              <View style={styles.favouriteBadge}>
                <Feather name="star" size={8} color={COLOR.text} />
              </View>
            )}
          </View>
          <View style={styles.categoryLabel}>
            <ThemedText style={styles.categoryName} numberOfLines={2}>{category.name}</ThemedText>
          </View>
        </Pressable>
      ))}
      <Pressable accessibilityRole="button" accessibilityLabel={action.accessibilityLabel}
        onPress={action.onPress}
        style={({ pressed }) => [styles.category, styles.newCategory, { width }, pressed && styles.categoryPressed]}>
        <View style={styles.categoryMarker}>
          <Feather name={action.icon} size={16} color={COLOR.muted} />
        </View>
        <View style={styles.categoryLabel}>
          <ThemedText style={[styles.categoryName, { color: COLOR.muted }]}>{action.label}</ThemedText>
        </View>
      </Pressable>
    </View>
  );
}
