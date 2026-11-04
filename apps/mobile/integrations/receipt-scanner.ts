import { requireOptionalNativeModule } from "expo";
import * as ImagePicker from "expo-image-picker";
import { Platform } from "react-native";
import { OcrLine, parseReceipt, ReceiptDraft } from "@/utils/receipt-parser";

interface ReceiptScannerNative {
  recognize(uri: string): Promise<OcrLine[]>;
}
const native = Platform.OS === "android"
  ? requireOptionalNativeModule<ReceiptScannerNative>("FinReceiptScanner") : null;

export type ReceiptSource = "camera" | "library";

export class ReceiptScanError extends Error {}

export const receiptScanner = {
  available: !!native,
  /** Resolves null when the user cancels the camera or picker. */
  async scan(source: ReceiptSource): Promise<ReceiptDraft | null> {
    if (!native) throw new ReceiptScanError("Receipt scanning needs the Android build.");
    if (source === "camera") {
      const permission = await ImagePicker.requestCameraPermissionsAsync();
      if (!permission.granted) throw new ReceiptScanError("Camera access was denied.");
    }
    const options: ImagePicker.ImagePickerOptions = { mediaTypes: ["images"], allowsEditing: true, quality: 1 };
    const result = source === "camera"
      ? await ImagePicker.launchCameraAsync(options)
      : await ImagePicker.launchImageLibraryAsync(options);
    if (result.canceled || !result.assets[0]) return null;
    const lines = await native.recognize(result.assets[0].uri);
    const valid = Array.isArray(lines) ? lines.filter((line) => typeof line?.text === "string") : [];
    if (!valid.length) throw new ReceiptScanError("No text was found. Try a sharper, well-lit photo.");
    return parseReceipt(valid);
  },
};
