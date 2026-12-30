import type { PaymentDraft } from "@/integrations/google-pay";
import { COLOR } from "@/constants/tokens";
import { formatAmount } from "@/utils/money";
import { StyleSheet, View } from "react-native";
import Button from "./ui/button";
import ThemedText from "./ui/themed-text";

const PEEK = 10;

export default function PaymentStack({ payments, onReview, onDismiss }: {
  payments: PaymentDraft[];
  onReview: (payment: PaymentDraft) => void;
  onDismiss: (id: string) => void;
}) {
  const payment = payments[0];
  if (!payment) return null;
  const depth = Math.min(payments.length - 1, 2);

  return (
    <View style={[styles.stack, { paddingBottom: depth * PEEK }]}>
      {Array.from({ length: depth }, (_, index) => {
        const level = index + 1;
        return <View key={level} pointerEvents="none" accessible={false}
          importantForAccessibility="no-hide-descendants"
          style={[styles.card, styles.layer, {
            left: level * 12, right: level * 12, top: level * PEEK,
            bottom: (depth - level) * PEEK, zIndex: 3 - level,
          }]} />;
      })}
      <View style={[styles.card, styles.front]}>
        <View style={styles.row}>
          <ThemedText style={styles.title}>Google Pay</ThemedText>
          <ThemedText style={payment.amount == null ? styles.count : undefined}>
            {payment.amount == null ? "Amount not found" : formatAmount(payment.amount)}
          </ThemedText>
        </View>
        <ThemedText style={styles.description} numberOfLines={3}>{payment.description}</ThemedText>
        {payments.length > 1 && <ThemedText style={styles.count} accessibilityLiveRegion="polite">
          {payments.length} payments waiting
        </ThemedText>}
        <View style={styles.actions}>
          <Button style={{ flex: 1 }} onPress={() => onReview(payment)}>
            <ThemedText style={styles.buttonText}>Review payment</ThemedText>
          </Button>
          <Button style={styles.dismiss} onPress={() => onDismiss(payment.id)}>
            <ThemedText style={styles.count}>Dismiss</ThemedText>
          </Button>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  stack: { position: "relative", marginBottom: 32 },
  card: { borderRadius: 20, borderWidth: 1, borderColor: COLOR.border, backgroundColor: COLOR.surface },
  layer: { position: "absolute" },
  front: { zIndex: 3, padding: 20, gap: 12 },
  row: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 12 },
  title: { fontSize: 14, fontWeight: "500" },
  description: { color: COLOR.muted, fontSize: 13, lineHeight: 20 },
  count: { color: COLOR.muted, fontSize: 12 },
  actions: { flexDirection: "row", gap: 8 },
  buttonText: { color: COLOR.onPrimary, fontWeight: "600", fontSize: 13 },
  dismiss: { backgroundColor: COLOR.elevated },
});
