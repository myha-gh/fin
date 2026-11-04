import { evaluateAmount, hasOperator, isValidExpressionInput } from "@/utils/math-expression";
import { amountFractionDigits, formatAmount } from "@/utils/money";
import { Category, Expense } from "@/types/entities";
import { COLOR } from "@/constants/tokens";
import React, { useEffect, useRef, useState } from "react";
import {
  ModalProps as RNModalProps,
  Pressable,
  StyleSheet,
  TextInput,
  View,
} from "react-native";
import Button from "./ui/button";
import CategorySelect from "./category-select";
import DatePickerAndTimePicker from "./ui/DatePickerAndTimePicker";
import Modal from "./ui/modal";
import ThemedInput from "./ui/themed-Input";
import ThemedText from "./ui/themed-text";
import { dialogStyles as styles } from "./ui/dialog-styles";

interface ModalProps extends RNModalProps {
  showModal: boolean;
  onClose: () => void;
  onSave: (expense: Expense) => void;
  onDelete?: (expense: Expense) => void;
  expense: Expense;
  categories?: Category[];
  description?: string;
  editing?: boolean;
}

function ExpenseModal({
  style,
  showModal,
  onClose,
  onSave,
  onDelete,
  expense,
  categories,
  description,
  editing = false,
  ...props
}: ModalProps) {
  const [localExpense, setLocalExpense] = useState<Expense>(expense);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [amountText, setAmountText] = useState(() => expense.amount === 0 ? "" : expense.amount.toString());

  const amountInputRef = useRef<TextInput>(null);
  const fractionDigits = amountFractionDigits(localExpense.currency);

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

  useEffect(() => {
    if (showModal && !expense.sourcePaymentId) {
      const timer = setTimeout(() => {
        amountInputRef.current?.focus();
      }, 100);
      return () => clearTimeout(timer);
    }
  }, [showModal, expense.sourcePaymentId]);

  const canSave = Number.isFinite(localExpense.amount) && localExpense.amount > 0
    && (!categories || categories.some((category) => category.id === localExpense.categoryId));

  return (
    <Modal
      {...props}
      style={style}
      animationType="fade"
      transparent={true}
      visible={showModal}
      onClose={onClose}
      showModal={showModal}
      title={editing ? "Edit expense" : "Add expense"}
    >
      {description && <ThemedText style={{ color: COLOR.muted, lineHeight: 20 }}>{description}</ThemedText>}
      {categories && (
        <View style={styles.field}>
          <ThemedText style={styles.label}>Category</ThemedText>
          {categories.length === 0 && <ThemedText>Create a category on the main screen first.</ThemedText>}
          <CategorySelect categories={categories} value={localExpense.categoryId}
            onChange={(categoryId) => setLocalExpense((previous) => ({ ...previous, categoryId }))} />
        </View>
      )}
      <View style={styles.field}>
        <ThemedText style={styles.label}>Amount {localExpense.currency ? `(${localExpense.currency})` : ""}</ThemedText>
        <ThemedInput
          accessibilityLabel="Amount"
          style={styles.input}
          ref={amountInputRef}
          keyboardType="decimal-pad"
          inputMode="decimal"
          placeholder="0.00"
          onSubmitEditing={() => canSave && onSave(localExpense)}
          value={amountText}
          onChangeText={updateAmountText}
        />
        <View style={calc.row}>
          {["+", "-", "×", "÷"].map((operator) => (
            <Pressable key={operator} accessibilityLabel={`Insert ${operator}`} onPress={() => appendOperator(operator)}
              style={({ pressed }) => [calc.key, { opacity: pressed ? 0.6 : 1 }]}>
              <ThemedText style={calc.keyText}>{operator}</ThemedText>
            </Pressable>
          ))}
          <Pressable accessibilityLabel="Calculate" onPress={collapseExpression}
            style={({ pressed }) => [calc.key, { opacity: pressed ? 0.6 : 1 }]}>
            <ThemedText style={calc.keyText}>=</ThemedText>
          </Pressable>
        </View>
        {showResult && (
          <ThemedText style={calc.result}>= {formatAmount(localExpense.amount, localExpense.currency)}</ThemedText>
        )}
      </View>
      <View style={styles.field}>
        <DatePickerAndTimePicker
          value={localExpense.date}
          onChange={(date) =>
            setLocalExpense((prev) => ({ ...prev, date: date.toISOString() }))
          }
        />
      </View>
      <Button disabled={!canSave} style={[styles.save, { opacity: canSave ? 1 : 0.5 }]} onPress={() => canSave && onSave(localExpense)}>
        <ThemedText style={styles.saveText}>Save</ThemedText>
      </Button>
      {editing && onDelete && (
        // Two taps, because Alert has no confirm buttons on web.
        <Pressable accessibilityRole="button"
          accessibilityLabel={confirmDelete ? "Confirm delete expense" : "Delete expense"}
          onPress={() => confirmDelete ? onDelete(expense) : setConfirmDelete(true)}
          style={({ pressed }) => [calc.delete, confirmDelete && calc.deleteConfirm, { opacity: pressed ? 0.7 : 1 }]}>
          <ThemedText style={[calc.deleteText, confirmDelete && { color: COLOR.onDanger }]}>
            {confirmDelete ? "Tap again to delete" : "Delete expense"}
          </ThemedText>
        </Pressable>
      )}
    </Modal>
  );
}

export default ExpenseModal;

const calc = StyleSheet.create({
  row: { flexDirection: "row", gap: 8 },
  key: {
    flex: 1,
    minHeight: 40,
    borderRadius: 8,
    backgroundColor: COLOR.bg,
    alignItems: "center",
    justifyContent: "center",
  },
  keyText: { color: COLOR.text, fontSize: 18, fontWeight: "500" },
  result: { color: COLOR.muted, fontSize: 13 },
  delete: { width: "100%", minHeight: 44, borderRadius: 8, alignItems: "center", justifyContent: "center" },
  deleteConfirm: { backgroundColor: COLOR.danger },
  deleteText: { color: COLOR.danger, fontSize: 14, fontWeight: "600" },
});
