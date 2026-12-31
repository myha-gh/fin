import CategoryModal from "@/components/category-modal";
import ExpenseModal from "@/components/expense-modal";
import { getDefaultCategoryColor } from "@/constants/category-colors";
import { StorageKeyKind, storageRead, storageRemove, storageUpsert, subscribeStorage } from "@/data/storage";
import { googlePay, PaymentDraft } from "@/integrations/google-pay";
import { receiptScanner, ReceiptScanError, ReceiptSource } from "@/integrations/receipt-scanner";
import { Category, Expense } from "@/types/entities";
import * as Linking from "expo-linking";
import { useEffect, useRef, useState } from "react";
import { orderAllCategories } from "@/utils/category-order";
import { CategoryDock, MainHeader, MonthSummary, RecentExpenses } from "@/components/main-sections";
import PaymentStack from "@/components/payment-stack";
import { styles } from "./main-styles";
import {
  Alert,
  AppState,
  ScrollView,
  View,
} from "react-native";
import "react-native-get-random-values";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { v4 as uuid } from "uuid";

export default function Main({ onSettings, onAnalytics, onDialogOpenChange }: {
  onSettings?: () => void;
  onAnalytics?: () => void;
  onDialogOpenChange?: (open: boolean) => void;
}) {
  const insets = useSafeAreaInsets();
  const [payments, setPayments] = useState<PaymentDraft[]>([]);
  const [paymentDescription, setPaymentDescription] = useState<string>();
  const paymentUrl = Linking.useURL();
  const [ready, setReady] = useState(false);
  const savingRef = useRef(false);
  const [openedPaymentId, setOpenedPaymentId] = useState<string>();
  const [showExpenseModal, setShowExpenseModal] = useState(false);
  const [editingExpense, setEditingExpense] = useState(false);
  const scanningRef = useRef(false);
  const [showCategoryModal, setShowCategoryModal] = useState(false);
  const [editingCategory, setEditingCategory] = useState(false);
  const dialogOpen = showExpenseModal || showCategoryModal;
  useEffect(() => {
    onDialogOpenChange?.(dialogOpen);
  }, [onDialogOpenChange, dialogOpen]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [category, setCategory] = useState<Category>({
    id: uuid(),
    color: "rgb(255, 0, 0)",
    name: "",
  });
  const [expenses, setExpenses] = useState<Expense[]>([]);

  const [expense, setExpense] = useState<Expense>({
    id: uuid(),
    amount: 0.0,
    date: new Date().toISOString(),
    categoryId: "0",
  });

  const showExpenseModalFunc = (categoryId: string) => {
    setEditingExpense(false);
    setPaymentDescription(undefined);
    setExpense({
      id: uuid(),
      amount: 0.0,
      date: new Date().toISOString(),
      categoryId,
    });
    setShowExpenseModal(true);
  };

  const reviewPayment = (payment: PaymentDraft) => {
    setEditingExpense(false);
    setPaymentDescription(payment.description);
    setExpense({
      id: uuid(), amount: payment.amount ?? 0, date: payment.date,
      sourcePaymentId: payment.id, categoryId: "",
    });
    setShowExpenseModal(true);
  };

  const scanReceiptFrom = async (source: ReceiptSource) => {
    if (scanningRef.current) return;
    scanningRef.current = true;
    try {
      const draft = await receiptScanner.scan(source);
      if (!draft) return;
      const found = [draft.merchant, draft.totalRow && `read "${draft.totalRow}"`].filter(Boolean).join(" · ");
      setEditingExpense(false);
      setPaymentDescription(`Scanned on this phone (${draft.confidence} confidence). ${found || "No total found."} Check before saving.`);
      setExpense({
        id: uuid(), amount: draft.amount ?? 0, date: draft.date ?? new Date().toISOString(),
        categoryId: "",
      });
      setShowExpenseModal(true);
    } catch (error) {
      Alert.alert("Receipt not read", error instanceof ReceiptScanError ? error.message : "Please try another photo.");
    } finally { scanningRef.current = false; }
  };

  const scanReceipt = () => Alert.alert("Scan receipt", "Text is read on this phone; the photo is not uploaded.", [
    { text: "Cancel", style: "cancel" },
    { text: "Gallery", onPress: () => scanReceiptFrom("library") },
    { text: "Camera", onPress: () => scanReceiptFrom("camera") },
  ]);

  const editExpense = (expense: Expense) => {
    setEditingExpense(true);
    setPaymentDescription(undefined);
    setExpense(expense);
    setShowExpenseModal(true);
  };

  const saveExpense = async (expense: Expense) => {
    if (savingRef.current || !ready || !Number.isFinite(expense.amount) || expense.amount <= 0
      || !categories.some((category) => category.id === expense.categoryId)) return;
    savingRef.current = true;
    try {
      // Also protects against a stale reminder following a save or app restart.
      const stored = await storageRead<Expense[]>(StorageKeyKind.expenses);
      const duplicate = expense.sourcePaymentId && stored.some((item) => item.sourcePaymentId === expense.sourcePaymentId && item.id !== expense.id);
      if (!duplicate) await storageUpsert(StorageKeyKind.expenses, expense);
      setExpenses(await storageRead<Expense[]>(StorageKeyKind.expenses));
      if (expense.sourcePaymentId) {
        googlePay.dismiss(expense.sourcePaymentId);
        setPayments(googlePay.pending());
      }
      setShowExpenseModal(false);
    } catch {
      Alert.alert("Expense was not saved", "Please try again.");
    } finally { savingRef.current = false; }
  };

  const deleteExpense = async (expense: Expense) => {
    try {
      await storageRemove(StorageKeyKind.expenses, expense.id);
      setExpenses(await storageRead<Expense[]>(StorageKeyKind.expenses));
      setShowExpenseModal(false);
    } catch {
      Alert.alert("Expense was not deleted", "Please try again.");
    }
  };

  const showCategoryModalFunc = () => {
    setEditingCategory(false);
    setCategory({
      id: uuid(),
      color: getDefaultCategoryColor(categories, category.color),
      name: "",
      createdAt: new Date().toISOString(),
    });
    setShowCategoryModal(true);
  };

  const editCategory = (existing: Category) => {
    setEditingCategory(true);
    setCategory(existing);
    setShowCategoryModal(true);
  };

  const toggleFavourite = async ({ favoriteAt, ...rest }: Category) => {
    try {
      await storageUpsert(StorageKeyKind.categories, favoriteAt ? rest : { ...rest, favoriteAt: new Date().toISOString() });
      setCategories(await storageRead<Category[]>(StorageKeyKind.categories));
    } catch { Alert.alert("Category was not saved", "Please try again."); }
  };

  const categoryMenu = (target: Category) => Alert.alert(target.name, undefined, [
    { text: "Cancel", style: "cancel" },
    { text: "Edit", onPress: () => editCategory(target) },
    { text: target.favoriteAt ? "Unfavourite" : "Favourite", onPress: () => { void toggleFavourite(target); } },
  ]);

  const addCategory = async (category: Category) => {
    if (!ready || savingRef.current) return;
    savingRef.current = true;
    try {
      await storageUpsert(StorageKeyKind.categories, category);
      setCategories(await storageRead<Category[]>(StorageKeyKind.categories));
      setShowCategoryModal(false);
      return true;
    } catch { Alert.alert("Category was not saved", "Please try again."); }
    finally { savingRef.current = false; }
  };

  useEffect(() => {
    let cancelled = false;
    const refresh = async () => {
      try {
        const [categories, expenses] = await Promise.all([
          storageRead<Category[]>(StorageKeyKind.categories), storageRead<Expense[]>(StorageKeyKind.expenses),
        ]);
        if (cancelled) return;
        setCategories(categories);
        setExpenses(expenses);
        setReady(true);
      } catch { if (!cancelled) Alert.alert("Could not load your data", "Your stored data has been preserved. Restart the app to try again."); }
    };
    const unsubscribe = subscribeStorage(() => { void refresh(); });
    void refresh();
    return () => { cancelled = true; unsubscribe(); };
  }, []);

  useEffect(() => {
    const refresh = () => {
      const pending = googlePay.pending();
      if (!ready) return;
      pending.filter((payment) => expenses.some((item) => item.sourcePaymentId === payment.id))
        .forEach((payment) => googlePay.dismiss(payment.id));
      setPayments(googlePay.pending());
    };
    googlePay.refresh();
    refresh();
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active") { googlePay.refresh(); refresh(); }
    });
    // The native listener also runs while this screen is active.
    const timer = setInterval(refresh, 3000);
    return () => { subscription.remove(); clearInterval(timer); };
  }, [ready, expenses]);

  useEffect(() => {
    if (!ready || !paymentUrl) return;
    const id = Linking.parse(paymentUrl).queryParams?.paymentId;
    if (typeof id !== "string" || id === openedPaymentId) return;
    const payment = payments.find((item) => item.id === id);
    if (payment) {
      // Synchronize the form with an external Android notification deep link.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      reviewPayment(payment);
      setOpenedPaymentId(id);
    }
  }, [ready, paymentUrl, payments, openedPaymentId]);

  return (
    <SafeAreaView style={styles.main} edges={["top"]}>
      <MainHeader
        onAnalytics={onAnalytics}
        onSettings={onSettings}
        onScanReceipt={receiptScanner.available ? scanReceipt : undefined}
      />
      <ScrollView testID="recent-expenses" style={styles.content}
        contentContainerStyle={styles.scrollingContent} showsVerticalScrollIndicator={false}>
        <MonthSummary expenses={expenses} />
        <PaymentStack payments={payments} onReview={reviewPayment}
          onDismiss={(id) => {
            googlePay.dismiss(id);
            setPayments(googlePay.pending());
          }} />
        <RecentExpenses expenses={expenses} categories={categories} onEdit={editExpense} />
      </ScrollView>
      {/* Docked at the bottom so every category is within thumb reach. */}
      <View style={[styles.categoryDock, { paddingBottom: 12 + insets.bottom }]}>
        <CategoryDock
          categories={categories}
          expenses={expenses}
          onNewExpense={showExpenseModalFunc}
          onCategoryMenu={categoryMenu}
          onNewCategory={showCategoryModalFunc}
        />
      </View>
      <CategoryModal
        key={`${category.id}:${showCategoryModal}`}
        showModal={showCategoryModal}
        category={category}
        editing={editingCategory}
        onClose={() => {
          setShowCategoryModal(false);
        }}
        onSave={addCategory}
      />
      <ExpenseModal
        key={`${expense.id}:${showExpenseModal}`}
        showModal={showExpenseModal}
        onClose={() => {
          setShowExpenseModal(false);
        }}
        expense={expense}
        categories={orderAllCategories(categories)}
        onCreateCategory={addCategory}
        description={paymentDescription}
        editing={editingExpense}
        onSave={saveExpense}
        onDelete={deleteExpense}
      />
    </SafeAreaView>
  );
}
