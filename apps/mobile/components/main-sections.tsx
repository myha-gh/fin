import { formatAmount } from "@/utils/money";
import { parseExpenseDate } from "@/utils/analytics-summary";
import { useMemo } from "react";
import { View } from "react-native";
import { Feather } from "@expo/vector-icons";
import { COLOR } from "@/constants/tokens";
import type { Category, Expense } from "@/types/entities";
import { styles } from "@/screens/main-styles";
import { homeCategories } from "@/utils/category-order";
import CategoryGrid from "./category-grid";
import TapPressable from "./ui/tap-pressable";
import ThemedText from "./ui/themed-text";
import { TopBar, TopBarButton } from "./ui/top-bar";

function formatExpenseDate(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleDateString(undefined, { day: "numeric", month: "long", year: "numeric" });
}

/** Stays pinned while the month total and expenses scroll beneath it. */
export function MainHeader({ onAnalytics, onSettings, onScanReceipt }: {
  onAnalytics?: () => void;
  onSettings?: () => void;
  onScanReceipt?: () => void;
}) {
  return (
    <View style={styles.header}>
      <TopBar actions={<>
        {onScanReceipt && <TopBarButton icon="camera" label="Scan receipt" onPress={onScanReceipt} />}
        <TopBarButton icon="bar-chart-2" label="Open analytics" onPress={onAnalytics} />
        <TopBarButton icon="settings" label="Open settings" onPress={onSettings} />
      </>}>
        <ThemedText style={styles.brand}>FIN</ThemedText>
        <View style={styles.brandBadge} />
      </TopBar>
    </View>
  );
}

export function MonthSummary({ expenses }: { expenses: Expense[] }) {
  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth();
  const total = useMemo(() => expenses.reduce((sum, expense) => {
    const date = parseExpenseDate(expense.date);
    return date.getFullYear() === year && date.getMonth() === month ? sum + expense.amount : sum;
  }, 0), [expenses, year, month]);

  return (
    <View style={styles.summary}>
      <View style={styles.sectionRow}>
        <View style={styles.monthBadge}>
          <View style={styles.statusDot} />
          <ThemedText style={styles.smallLabel}>
            {new Date().toLocaleString("default", { month: "long", year: "numeric" })}
          </ThemedText>
        </View>
      </View>
      <View style={styles.totalRow}>
        <ThemedText style={styles.total}>{formatAmount(total)}</ThemedText>
      </View>
    </View>
  );
}

/** One-tap category tiles for starting an expense. */
export function CategoryDock({ categories, expenses, onNewExpense, onCategoryMenu, onNewCategory }: {
  categories: Category[];
  expenses: Expense[];
  onNewExpense: (categoryId: string) => void;
  onCategoryMenu: (category: Category) => void;
  onNewCategory: () => void;
}) {
  const shownCategories = useMemo(() => homeCategories(categories, expenses), [categories, expenses]);

  return (
    <CategoryGrid roomy categories={shownCategories}
      onPress={(category) => onNewExpense(category.id)}
      onLongPress={onCategoryMenu}
      action={{ icon: "plus", label: "New", accessibilityLabel: "Create category", onPress: onNewCategory }} />
  );
}

type RecentExpensesProps = {
  expenses: Expense[];
  categories: Category[];
  onEdit: (expense: Expense) => void;
};

export function RecentExpenses({ expenses, categories, onEdit }: RecentExpensesProps) {
  const categoriesById = useMemo(
    () => new Map(categories.map((category) => [category.id, category])),
    [categories],
  );
  const expenseGroups = useMemo(() => {
    const groups = new Map<string, Expense[]>();
    const sortedExpenses = [...expenses].sort((a, b) =>
      (Date.parse(b.date) || 0) - (Date.parse(a.date) || 0));
    for (const expense of sortedExpenses) {
      const date = formatExpenseDate(expense.date);
      const group = groups.get(date);
      if (group) group.push(expense);
      else groups.set(date, [expense]);
    }
    return Array.from(groups, ([date, items]) => ({ date, items }));
  }, [expenses]);

  return (
    <View style={styles.recentExpenses}>
      <View style={styles.sectionRow}>
        <ThemedText accessibilityRole="header" style={styles.sectionTitle}>Recent expenses</ThemedText>
        <ThemedText style={styles.count}>{expenses.length}</ThemedText>
      </View>
      {expenses.length === 0 ? (
        <View style={styles.empty}>
          <View style={styles.emptyIcon}><Feather name="list" size={20} color={COLOR.muted} /></View>
          <ThemedText style={styles.rowTitle}>A fresh start.</ThemedText>
          <ThemedText style={styles.emptyText}>
            Your expenses will appear here. Start with a category below.
          </ThemedText>
        </View>
      ) : (
        <View style={styles.expenseGroups}>
          {expenseGroups.map(({ date, items }) => (
            <View key={date} style={styles.expenseGroup}>
              <ThemedText accessibilityRole="header" style={styles.expenseDate}>{date}</ThemedText>
              <View style={styles.expenseList}>
                {items.map((expense) => {
                  const category = categoriesById.get(expense.categoryId);
                  const categoryName = category?.name ?? "Uncategorized";
                  const amount = formatAmount(expense.amount);
                  return (
                    <TapPressable key={expense.id} accessibilityRole="button"
                      accessibilityLabel={`Edit ${categoryName} expense, ${amount}, ${date}`}
                      onPress={() => onEdit(expense)}
                      style={({ pressed }) => [styles.expenseRow, pressed && styles.categoryPressed]}>
                      <View style={styles.expenseIcon}>
                        <View style={[styles.categoryDot, { backgroundColor: category?.color ?? COLOR.muted }]} />
                      </View>
                      <View style={styles.expenseDetail}>
                        <ThemedText style={styles.rowTitle} numberOfLines={1}>{categoryName}</ThemedText>
                      </View>
                      <ThemedText style={styles.amount}>{amount}</ThemedText>
                    </TapPressable>
                  );
                })}
              </View>
            </View>
          ))}
        </View>
      )}
    </View>
  );
}
