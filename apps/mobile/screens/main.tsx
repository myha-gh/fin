import AllCategoriesModal from "@/components/all-categories-modal";
import CategoryModal from "@/components/category-modal";
import ExpenseModal from "@/components/expense-modal";
import ThemedText from "@/components/ui/themed-text";
import { COLOR } from "@/constants/tokens";
import { getDefaultCategoryColor } from "@/constants/category-colors";
import { StorageKeyKind, storageRead, storageRemove, storageUpsert, subscribeStorage } from "@/data/storage";
import { googlePay, PaymentDraft } from "@/integrations/google-pay";
import { receiptScanner, ReceiptScanError, ReceiptSource } from "@/integrations/receipt-scanner";
import { Category, Expense } from "@/types/entities";
import { BlurTargetView, BlurView } from "expo-blur";
import * as Linking from "expo-linking";
import { useEffect, useRef, useState } from "react";
import { useExpenseSheet } from "@/hooks/use-expense-sheet";
import { orderAllCategories } from "@/utils/category-order";
import { MainOverview, RecentExpenses } from "@/components/main-sections";
import { styles } from "./main-styles";
import {
  Alert,
  Animated,
  AppState,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from "react-native";
import "react-native-get-random-values";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { v4 as uuid } from "uuid";

const AnimatedBlurView = Animated.createAnimatedComponent(BlurView);

export default function Main({ onSettings, onAnalytics, onDialogOpenChange }: {
  onSettings?: () => void;
  onAnalytics?: () => void;
  onDialogOpenChange?: (open: boolean) => void;
}) {
  const insets = useSafeAreaInsets();
  const blurTarget = useRef<View>(null);
  const [viewportHeight, setViewportHeight] = useState(0);
  const [overviewHeight, setOverviewHeight] = useState(0);
  const [sheetPeekHeight, setSheetPeekHeight] = useState(0);
  const [payments, setPayments] = useState<PaymentDraft[]>([]);
  const [paymentDescription, setPaymentDescription] = useState<string>();
  const paymentUrl = Linking.useURL();
  const [ready, setReady] = useState(false);
  const savingRef = useRef(false);
  const [openedPaymentId, setOpenedPaymentId] = useState<string>();
  const [showExpenseModal, setShowExpenseModal] = useState(false);
  const [editingExpense, setEditingExpense] = useState(false);
  const [scannedReceipt, setScannedReceipt] = useState(false);
  const scanningRef = useRef(false);
  const [showCategoryModal, setShowCategoryModal] = useState(false);
  const [editingCategory, setEditingCategory] = useState(false);
  const [showAllCategories, setShowAllCategories] = useState(false);
  const dialogOpen = showExpenseModal || showCategoryModal || showAllCategories;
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

  const {
    scrollY, expenseSheet, expenseList, expensesExpanded, sheetTravel, sheetGesture, settleSheet,
    headerTouchHandlers, sheetTouchHandlers, onListScroll, listScrollEnabled,
  } = useExpenseSheet(
    overviewHeight,
    viewportHeight,
    sheetPeekHeight + insets.bottom,
    dialogOpen,
  );

  const overviewOverflows = viewportHeight > 0 && sheetPeekHeight > 0
    && overviewHeight + sheetPeekHeight + insets.bottom > viewportHeight;
  const OverviewContainer = overviewOverflows ? ScrollView : View;

  const [expense, setExpense] = useState<Expense>({
    id: uuid(),
    amount: 0.0,
    date: new Date().toISOString(),
    categoryId: "0",
  });

  const showExpenseModalFunc = (categoryId: string) => {
    setEditingExpense(false);
    setScannedReceipt(false);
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
    setScannedReceipt(false);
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
      setScannedReceipt(true);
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
    setScannedReceipt(false);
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
    setShowAllCategories(false);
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
    setShowAllCategories(false);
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
      <View style={styles.viewport}
        onLayout={(event) => setViewportHeight(event.nativeEvent.layout.height)}
      >
        {/* The overview only scrolls when it is too tall to fit above the collapsed
            sheet (small screens, several payment cards); otherwise only the sheet moves. */}
        <OverviewContainer style={styles.content} {...(overviewOverflows ? {
          showsVerticalScrollIndicator: false,
          contentContainerStyle: { paddingBottom: sheetPeekHeight + insets.bottom },
        } : {})}>
          {/* Include the status-bar inset in both the target and blur without moving the overview. */}
          <BlurTargetView ref={blurTarget} style={{
            marginTop: -insets.top,
            paddingTop: insets.top,
            minHeight: viewportHeight + insets.top,
            backgroundColor: COLOR.bg,
          }}>
            <MainOverview
              categories={categories}
              expenses={expenses}
              payments={payments}
              onHeightChange={setOverviewHeight}
              onAnalytics={onAnalytics}
              onSettings={onSettings}
              onScanReceipt={receiptScanner.available ? scanReceipt : undefined}
              onNewExpense={showExpenseModalFunc}
              onCategoryMenu={categoryMenu}
              onMoreCategories={() => setShowAllCategories(true)}
              onReviewPayment={reviewPayment}
              onDismissPayment={(id) => {
                googlePay.dismiss(id);
                setPayments(googlePay.pending());
              }}
            />
          </BlurTargetView>
          <AnimatedBlurView
            pointerEvents="none"
            blurTarget={blurTarget}
            blurMethod="dimezisBlurView"
            tint="dark"
            intensity={55}
            style={[
              StyleSheet.absoluteFill,
              { top: -insets.top, bottom: undefined, height: Math.max(viewportHeight, overviewHeight) + insets.top, opacity: scrollY.interpolate({
                inputRange: [0, 220],
                outputRange: [0, 1],
                extrapolate: "clamp",
              }) },
            ]}
          />
        </OverviewContainer>
        <Animated.View ref={expenseSheet} testID="recent-expenses" {...sheetTouchHandlers} {...sheetGesture.panHandlers}
          style={[styles.expenseSheet, { height: viewportHeight, transform: [{ translateY: Animated.subtract(sheetTravel, scrollY) }] }]}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={expensesExpanded ? "Close expenses" : "Open expenses"}
            accessibilityState={{ expanded: expensesExpanded }}
            {...headerTouchHandlers}
            onLayout={(event) => setSheetPeekHeight(event.nativeEvent.layout.height)}
            onPress={() => settleSheet(!expensesExpanded)}
            style={({ pressed }) => [styles.sheetHeader, pressed && { opacity: 0.7 }]}
          >
            <View style={styles.sheetHandle} />
            <View style={styles.sectionRow}>
              <ThemedText style={styles.sectionTitle}>Recent expenses</ThemedText>
              <View style={styles.sheetHeaderActions}>
                <ThemedText style={styles.count}>{expenses.length}</ThemedText>
              </View>
            </View>
          </Pressable>
          <Animated.ScrollView ref={expenseList} scrollEnabled={listScrollEnabled}
            showsVerticalScrollIndicator={false} scrollEventThrottle={16}
            onScroll={onListScroll}>
            <View
              style={[styles.scrollingContent, { paddingBottom: 32 + insets.bottom }]}>
              <RecentExpenses expenses={expenses} categories={categories} onEdit={editExpense} onDelete={deleteExpense} />
            </View>
          </Animated.ScrollView>
        </Animated.View>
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
      <AllCategoriesModal
        showModal={showAllCategories}
        categories={categories}
        onClose={() => setShowAllCategories(false)}
        onSelect={(selected) => {
          setShowAllCategories(false);
          showExpenseModalFunc(selected.id);
        }}
        onCategoryMenu={categoryMenu}
        onNewCategory={showCategoryModalFunc}
      />
      <ExpenseModal
        key={`${expense.id}:${showExpenseModal}`}
        showModal={showExpenseModal}
        onClose={() => {
          setShowExpenseModal(false);
        }}
        expense={expense}
        categories={editingExpense || scannedReceipt || expense.sourcePaymentId ? orderAllCategories(categories) : undefined}
        description={paymentDescription}
        editing={editingExpense}
        onSave={saveExpense}
        onDelete={deleteExpense}
      />
    </SafeAreaView>
  );
}
