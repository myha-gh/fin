import { Feather } from "@expo/vector-icons";
import { useState } from "react";
import { Pressable, View } from "react-native";
import { COLOR } from "@/constants/tokens";
import { styles } from "@/screens/main-styles";
import type { Category } from "@/types/entities";
import ThemedText from "./ui/themed-text";

const CATEGORY_GAP = 8;

/** Home shortcuts and the full category picker share the same tiles. */
export default function CategoryGrid({ categories, onPress, onLongPress, selectedId, action, roomy = false }: {
  categories: Category[];
  onPress: (category: Category) => void;
  selectedId?: string;
  /** Same tiles with more vertical padding, for the home dock. */
  roomy?: boolean;
  onLongPress?: (category: Category) => void;
  action: { icon: keyof typeof Feather.glyphMap; label: string; accessibilityLabel: string; onPress: () => void };
}) {
  const [gridWidth, setGridWidth] = useState(0);
  const picking = selectedId !== undefined;
  const columns = picking ? 3 : 4;
  const gap = roomy ? 4 : CATEGORY_GAP;
  const width = gridWidth > 0
    ? (gridWidth - (columns - 1) * gap) / columns
    : picking ? "30%" as const : "23%" as const;

  return (
    <View style={[styles.categoryGrid, roomy && styles.roomyGrid]} onLayout={(event) => setGridWidth(event.nativeEvent.layout.width)}>
      {categories.map((category) => (
        <Pressable key={category.id} accessibilityRole="button"
          accessibilityState={picking ? { selected: category.id === selectedId } : undefined}
          accessibilityLabel={picking ? category.name : `Add expense to ${category.name}${category.favoriteAt ? ", favourite" : ""}`}
          accessibilityHint={onLongPress && "Long press to favourite or edit"}
          accessibilityActions={onLongPress && [{ name: "longpress", label: "Favourite or edit" }]}
          onAccessibilityAction={onLongPress && (() => onLongPress(category))}
          onPress={() => onPress(category)}
          onLongPress={onLongPress && (() => onLongPress(category))}
          style={({ pressed }) => [styles.category, roomy && styles.roomyCategory, { width }, category.id === selectedId && styles.selectedCategory, pressed && styles.categoryPressed]}>
          {category.id === selectedId && (
            <Feather name="check" color={COLOR.text} size={15} style={styles.categoryCheck} />
          )}
          <View style={styles.categoryMarker}>
            <View style={[styles.categoryDot, { backgroundColor: category.color }]} />
            {category.favoriteAt && (
              <View style={styles.favouriteBadge}>
                <Feather name="star" size={8} color={COLOR.text} />
              </View>
            )}
          </View>
          <View style={[styles.categoryLabel, roomy && styles.roomyLabel]}>
            <ThemedText style={styles.categoryName} numberOfLines={roomy ? 1 : 2}>{category.name}</ThemedText>
          </View>
        </Pressable>
      ))}
      <Pressable accessibilityRole="button" accessibilityLabel={action.accessibilityLabel}
        onPress={action.onPress}
        style={({ pressed }) => [styles.category, styles.newCategory, roomy && styles.roomyCategory, { width }, pressed && styles.categoryPressed]}>
        <View style={styles.categoryMarker}>
          <Feather name={action.icon} size={16} color={COLOR.muted} />
        </View>
        <View style={[styles.categoryLabel, roomy && styles.roomyLabel]}>
          <ThemedText style={[styles.categoryName, { color: COLOR.muted }]}>{action.label}</ThemedText>
        </View>
      </Pressable>
    </View>
  );
}
