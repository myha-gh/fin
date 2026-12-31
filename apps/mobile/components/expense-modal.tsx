import { evaluateAmount, hasOperator, isValidExpressionInput } from "@/utils/math-expression";
import { AMOUNT_FRACTION_DIGITS as fractionDigits, formatAmount } from "@/utils/money";
import { Category, Expense } from "@/types/entities";
import { COLOR } from "@/constants/tokens";
import { Feather } from "@expo/vector-icons";
import { type ComponentRef, useEffect, useRef, useState } from "react";
import { Keyboard, Pressable, ScrollView, StyleSheet, TextInput, View } from "react-native";
import { v4 as uuid } from "uuid";
import { getDefaultCategoryColor } from "@/constants/category-colors";
import { CategoryForm } from "./category-modal";
import FullScreenModal from "./ui/full-screen-modal";
import Button from "./ui/button";
import { TopBarButton } from "./ui/top-bar";
import { dialogStyles } from "./ui/dialog-styles";
import { styles as homeStyles } from "@/screens/main-styles";
import CategorySelect from "./category-select";
import DatePickerAndTimePicker from "./ui/DatePickerAndTimePicker";
import ThemedText from "./ui/themed-text";

interface ModalProps {
  showModal: boolean;
  onClose: () => void;
  onSave: (expense: Expense) => void;
  onDelete?: (expense: Expense) => void;
  expense: Expense;
  categories: Category[];
  onCreateCategory: (category: Category) => Promise<boolean | undefined>;
  description?: string;
  editing?: boolean;
}

function ExpenseModal({
  onCreateCategory,
  showModal,
  onClose,
  onSave,
  onDelete,
  expense,
  categories,
  description,
  editing = false,
}: ModalProps) {
  const [localExpense, setLocalExpense] = useState<Expense>(expense);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [amountText, setAmountText] = useState(() => expense.amount === 0 ? "" : expense.amount.toString());

  const amountInputRef = useRef<ComponentRef<typeof TextInput>>(null);

  const updateAmountText = (text: string) => {
    if (!isValidExpressionInput(text, fractionDigits)) return;
    setAmountText(text);
    setLocalExpense((prev) => ({ ...prev, amount: evaluateAmount(text, fractionDigits) }));
  };

  const appendOperator = (operator: string) => {
    const trimmed = amountText.trimEnd();
    if (trimmed === "") return;
    // Replace a trailing operator instead of stacking them.
    updateAmountText(trimmed.replace(/[+\-×÷*/]$/, "") + operator);
    amountInputRef.current?.focus();
  };

  const collapseExpression = () => {
    if (hasOperator(amountText) && Number.isFinite(localExpense.amount)) {
      setAmountText(localExpense.amount.toString());
    }
  };

  const showResult = hasOperator(amountText) && Number.isFinite(localExpense.amount);

  const [choosing, setChoosing] = useState(false);
  // Android can reject a keyboard request before the modal owns window focus.
  useEffect(() => {
    if (!showModal || choosing) return;
    const timer = setTimeout(() => amountInputRef.current?.focus(), 120);
    return () => clearTimeout(timer);
  }, [showModal, choosing]);

  const [draft, setDraft] = useState<Category>();
  const selected = categories.find(category => category.id === localExpense.categoryId);
  const canSave = Number.isFinite(localExpense.amount) && localExpense.amount > 0 && !!selected;

  const select = (categoryId: string) => {
    setLocalExpense(previous => ({ ...previous, categoryId }));
    setChoosing(false);
  };

  const remove = editing && onDelete && (
    <TopBarButton icon="trash-2" label="Delete expense"
      onPress={() => { Keyboard.dismiss(); setConfirmDelete(true); }} />
  );

  return (
    <FullScreenModal visible={showModal}
      onClose={draft ? () => setDraft(undefined) : choosing ? () => setChoosing(false) : onClose}
      title={draft ? "Add category" : choosing ? "Categories" : editing ? "Edit expense" : "Add expense"}
      action={!choosing && remove}>
      {draft ? (
        <CategoryForm showModal category={draft} onSave={async category => {
          if (await onCreateCategory(category)) {
            setDraft(undefined);
            select(category.id);
          }
        }} />
      ) : choosing ? (
        <CategorySelect categories={categories} value={localExpense.categoryId} onChange={select}
          onCreate={() => setDraft({
            id: uuid(), name: "", createdAt: new Date().toISOString(),
            color: getDefaultCategoryColor(categories, selected?.color ?? ""),
          })} />
      ) : (
        <>
          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.content}>
            <View style={styles.hero}>
              <TextInput ref={amountInputRef} accessibilityLabel="Amount"
                style={[styles.amount, amountText.length > 10 && styles.longAmount]}
                keyboardType="decimal-pad" inputMode="decimal" placeholder="0.00"
                placeholderTextColor={COLOR.muted} value={amountText} onChangeText={updateAmountText}
                onSubmitEditing={() => canSave && onSave(localExpense)} />
              {showResult && <ThemedText style={styles.note}>= {formatAmount(localExpense.amount)}</ThemedText>}
              {description && <ThemedText style={styles.note}>{description}</ThemedText>}
            </View>
            <View style={styles.details}>
              <Pressable accessibilityRole="button" accessibilityLabel={`Category, ${selected?.name ?? "Select"}`}
                style={styles.category} onPress={() => {
                  Keyboard.dismiss();
                  setConfirmDelete(false);
                  setChoosing(true);
                }}>
                <ThemedText style={[dialogStyles.label, styles.label]}>Category</ThemedText>
                {selected && (
                  <View style={homeStyles.categoryMarker}>
                    <View style={[homeStyles.categoryDot, { backgroundColor: selected.color }]} />
                  </View>
                )}
                <ThemedText numberOfLines={1} style={styles.name}>{selected?.name ?? "Select"}</ThemedText>
                <Feather name="chevron-right" size={17} color={COLOR.muted} />
              </Pressable>
              <DatePickerAndTimePicker value={localExpense.date}
                onChange={date => setLocalExpense(prev => ({ ...prev, date: date.toISOString() }))} />
            </View>
          </ScrollView>
          {confirmDelete && onDelete ? (
            <View style={styles.row}>
              <Button style={styles.cancel} onPress={() => setConfirmDelete(false)}><ThemedText>Cancel</ThemedText></Button>
              <Button style={styles.delete} onPress={() => onDelete(expense)}><ThemedText>Confirm delete</ThemedText></Button>
            </View>
          ) : (
            <>
              <Button accessibilityRole="button" disabled={!canSave} style={dialogStyles.save} onPress={() => canSave && onSave(localExpense)}>
                <ThemedText style={dialogStyles.saveText}>{editing ? "Save" : "Add expense"}</ThemedText>
              </Button>
              <View style={styles.row}>
                {["+", "-", "×", "÷", "="].map(operator => (
                  <Pressable key={operator} accessibilityRole="button"
                    accessibilityLabel={operator === "=" ? "Calculate" : `Insert ${operator}`}
                    onPress={() => operator === "=" ? collapseExpression() : appendOperator(operator)}
                    style={({ pressed }) => [styles.key, pressed && styles.pressed]}>
                    <ThemedText style={styles.keyText}>{operator}</ThemedText>
                  </Pressable>
                ))}
              </View>
            </>
          )}
        </>
      )}
    </FullScreenModal>
  );
}

export default ExpenseModal;

const styles = StyleSheet.create({
  content: { flexGrow: 1, paddingBottom: 14 },
  hero: { flexGrow: 1, justifyContent: "center", paddingVertical: 12, gap: 6 },
  amount: { fontSize: 44, fontWeight: "500", letterSpacing: -1, fontVariant: ["tabular-nums"], color: COLOR.text, textAlign: "center", padding: 0, minHeight: 60 },
  longAmount: { fontSize: 28 },
  note: { color: COLOR.muted, textAlign: "center" },
  details: { backgroundColor: COLOR.surface, borderRadius: 12, paddingHorizontal: 12, paddingBottom: 12, gap: 12 },
  category: { flexDirection: "row", alignItems: "center", gap: 8, minHeight: 52, borderBottomWidth: StyleSheet.hairlineWidth, borderColor: COLOR.border },
  label: { marginRight: "auto" },
  name: { fontWeight: "600", flexShrink: 1 },
  row: { flexDirection: "row", gap: 8, paddingVertical: 6 },
  key: { flex: 1, minHeight: 44, alignItems: "center", justifyContent: "center", borderRadius: 8 },
  pressed: { backgroundColor: COLOR.border },
  keyText: { fontSize: 18, fontWeight: "500" },
  cancel: { flex: 1, backgroundColor: COLOR.border },
  delete: { flex: 2, backgroundColor: COLOR.danger },
});
