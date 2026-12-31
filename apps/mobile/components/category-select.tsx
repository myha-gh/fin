import type { Category } from "@/types/entities";
import { SCREEN_LAYOUT } from "@/constants/tokens";
import { ScrollView } from "react-native";
import CategoryGrid from "./category-grid";

export default function CategorySelect({ categories, value, onChange, onCreate }: {
  categories: Category[];
  value: string;
  onChange: (id: string) => void;
  onCreate: () => void;
}) {
  return (
    <ScrollView contentContainerStyle={{ paddingVertical: SCREEN_LAYOUT.gap }}>
      <CategoryGrid categories={categories} selectedId={value} onPress={category => onChange(category.id)}
        action={{ icon: "plus", label: "New", accessibilityLabel: "Create category", onPress: onCreate }} />
    </ScrollView>
  );
}
