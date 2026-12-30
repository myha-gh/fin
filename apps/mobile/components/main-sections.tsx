import { formatAmount } from "@/utils/money";
import { parseExpenseDate } from "@/utils/analytics-summary";
import { useMemo, useState } from "react";
import { Pressable, View } from "react-native";
import { Feather } from "@expo/vector-icons";
import { COLOR } from "@/constants/tokens";
import type { PaymentDraft } from "@/integrations/google-pay";
import type { Category, Expense } from "@/types/entities";
import { styles } from "@/screens/main-styles";
import { homeCategories } from "@/utils/category-order";
import CategoryGrid from "./category-grid";
import PaymentStack from "./payment-stack";
import SwipeableRow from "./swipeable-row";
import ThemedText from "./ui/themed-text";
import { TopBar, TopBarButton } from "./ui/top-bar";

function formatExpenseDate(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleDateString(undefined, { day: "numeric", month: "long", year: "numeric" });
}

type OverviewProps = {
  categories: Category[];
  expenses: Expense[];
  payments: PaymentDraft[];
  onHeightChange: (height: number) => void;
  onAnalytics?: () => void;
  onSettings?: () => void;
  onScanReceipt?: () => void;
  onNewExpense: (categoryId: string) => void;
  onCategoryMenu: (category: Category) => void;
  onMoreCategories: () => void;
  onReviewPayment: (payment: PaymentDraft) => void;
  onDismissPayment: (id: string) => void;
};

export function MainOverview({
  categories, expenses, payments, onHeightChange, onAnalytics, onSettings, onScanReceipt,
  onNewExpense, onCategoryMenu, onMoreCategories, onReviewPayment, onDismissPayment,
}: OverviewProps) {
  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth();
  const total = useMemo(() => expenses.reduce((sum, expense) => {
    const date = parseExpenseDate(expense.date);
    return date.getFullYear() === year && date.getMonth() === month ? sum + expense.amount : sum;
  }, 0), [expenses, year, month]);
  const shownCategories = useMemo(() => homeCategories(categories, expenses), [categories, expenses]);

  return (
    <View style={styles.overview} onLayout={(event) => onHeightChange(event.nativeEvent.layout.height)}>
      <TopBar actions={<>
        {onScanReceipt && <TopBarButton icon="camera" label="Scan receipt" onPress={onScanReceipt} />}
        <TopBarButton icon="bar-chart-2" label="Open analytics" onPress={onAnalytics} />
        <TopBarButton icon="settings" label="Open settings" onPress={onSettings} />
      </>}>
        <ThemedText style={styles.brand}>FIN</ThemedText>
        <View style={styles.brandBadge} />
      </TopBar>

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

      <PaymentStack payments={payments} onReview={onReviewPayment} onDismiss={onDismissPayment} />

      <View style={styles.section}>
        <View style={styles.sectionRow}>
          <ThemedText style={styles.sectionTitle}>Categories</ThemedText>
        </View>
        <CategoryGrid categories={shownCategories}
          onPress={(category) => onNewExpense(category.id)}
          onLongPress={onCategoryMenu}
          action={{ icon: "grid", label: "More", accessibilityLabel: "Show all categories", onPress: onMoreCategories }} />
      </View>
    </View>
  );
}

type RecentExpensesProps = {
  expenses: Expense[];
  categories: Category[];
  onEdit: (expense: Expense) => void;
  onDelete: (expense: Expense) => void;
};

export function RecentExpenses({ expenses, categories, onEdit, onDelete }: RecentExpensesProps) {
  const [openId, setOpenId] = useState<string>();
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
    <View style={styles.section}>
      {expenses.length === 0 ? (
        <View style={styles.empty}>
          <View style={styles.emptyIcon}><Feather name="list" size={20} color={COLOR.muted} /></View>
          <ThemedText style={styles.rowTitle}>A fresh start.</ThemedText>
          <ThemedText style={styles.emptyText}>
            Your expenses will appear here. Start with a category above.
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
                    <SwipeableRow key={expense.id} open={openId === expense.id}
                      onOpenChange={(open) => setOpenId(open ? expense.id : undefined)}
                      onDelete={() => onDelete(expense)}
                      deleteLabel={`Delete ${categoryName} expense, ${amount}, ${date}`}>
                      <Pressable accessibilityRole="button"
                        accessibilityLabel={`Edit ${categoryName} expense, ${amount}, ${date}`}
                        accessibilityHint="Swipe left to delete"
                        onPress={() => {
                          // A tap on a swiped-open row only closes it.
                          if (openId) setOpenId(undefined);
                          else onEdit(expense);
                        }}
                        style={({ pressed }) => [styles.expenseRow, pressed && styles.categoryPressed]}>
                        <View style={styles.expenseIcon}>
                          <View style={[styles.categoryDot, { backgroundColor: category?.color ?? COLOR.muted }]} />
                        </View>
                        <View style={styles.expenseDetail}>
                          <ThemedText style={styles.rowTitle} numberOfLines={1}>{categoryName}</ThemedText>
                        </View>
                        <ThemedText style={styles.amount}>{amount}</ThemedText>
                      </Pressable>
                    </SwipeableRow>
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
