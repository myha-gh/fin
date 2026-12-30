import { useMemo } from "react";
import type { Category } from "@/types/entities";
import { orderAllCategories } from "@/utils/category-order";
import CategoryGrid from "./category-grid";
import Sheet from "./ui/sheet";

/** Every category: starred first, then oldest first, with "New" at the end. */
export default function AllCategoriesModal({ showModal, categories, onClose, onSelect, onCategoryMenu, onNewCategory }: {
  showModal: boolean;
  categories: Category[];
  onClose: () => void;
  onSelect: (category: Category) => void;
  onCategoryMenu: (category: Category) => void;
  onNewCategory: () => void;
}) {
  const ordered = useMemo(() => orderAllCategories(categories), [categories]);
  return (
    <Sheet showModal={showModal} onClose={onClose} title="Categories">
      <CategoryGrid categories={ordered} onPress={onSelect} onLongPress={onCategoryMenu}
        action={{ icon: "plus", label: "New", accessibilityLabel: "Create category", onPress: onNewCategory }} />
    </Sheet>
  );
}
