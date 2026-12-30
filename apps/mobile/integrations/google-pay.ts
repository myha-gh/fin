import { requireOptionalNativeModule } from "expo";
import { PermissionsAndroid, Platform } from "react-native";

export interface PaymentDraft {
  id: string;
  /** Null when the notification had no readable EUR amount; the user enters it by hand. */
  amount: number | null;
  date: string;
  description: string;
}
interface Status {
  enabled: boolean;
  accessGranted: boolean;
  notificationsGranted: boolean;
  listenerConnected: boolean;
  lastEventAt: number | null;
  lastOutcome: string | null;
  lastCapturedAt: number | null;
  lastReminderOutcome: string | null;
}
interface GooglePayNative {
  getStatus(): Status;
  setEnabled(enabled: boolean): void;
  getPending(): string[];
  refresh(): void;
  openNotificationSettings(): void;
  dismiss(id: string): void;
  openAccessSettings(): void;
}
const native = Platform.OS === "android"
  ? requireOptionalNativeModule<GooglePayNative>("FinGooglePay") : null;

export const googlePay = {
  available: !!native,
  status: (): Status => ({
    enabled: false, accessGranted: false, notificationsGranted: false, listenerConnected: false,
    lastEventAt: null, lastOutcome: null, lastCapturedAt: null, lastReminderOutcome: null,
    ...native?.getStatus(),
  }),
  pending: (): PaymentDraft[] => (native?.getPending() ?? []).flatMap((raw) => {
    try {
      const payment = JSON.parse(raw);
      const amountOk = payment.amount == null || (Number.isFinite(payment.amount) && payment.amount > 0);
      return typeof payment.id === "string" && amountOk && typeof payment.description === "string"
        && !Number.isNaN(Date.parse(payment.date)) ? [payment as PaymentDraft] : [];
    } catch { return []; }
  }),
  refresh: () => native?.refresh(),
  openNotificationSettings: () => native?.openNotificationSettings(),
  dismiss: (id: string) => native?.dismiss(id),
  setEnabled: (enabled: boolean) => native?.setEnabled(enabled),
  openAccessSettings: () => native?.openAccessSettings(),
  async requestNotifications() {
    if (Platform.OS === "android" && Number(Platform.Version) >= 33) {
      await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS);
    }
  },
};
