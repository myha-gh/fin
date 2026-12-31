import { StyleSheet } from "react-native";
import { COLOR } from "@/constants/tokens";

export const sheetStyles = StyleSheet.create({
  keyboard: { flex: 1, alignSelf: "stretch" },
  bg: {
    flex: 1,
    justifyContent: "flex-end",
    alignItems: "stretch",
    backgroundColor: "rgba(0,0,0,0.5)",
  },
  container: {
    flexShrink: 1,
    backgroundColor: COLOR.surface,
    borderTopWidth: 1,
    borderColor: COLOR.border,
    padding: 24,
    gap: 24,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: -8 },
    shadowOpacity: 0.2,
    shadowRadius: 24,
    elevation: 12,
  },
  compactContainer: { paddingTop: 6, gap: 6 },
  compactContent: { gap: 8 },
  header: { width: "100%", flexDirection: "row", alignItems: "center", gap: 16 },
  title: { flex: 1, fontSize: 20, fontWeight: "600", letterSpacing: -0.5 },
  close: { width: 44, height: 44, alignItems: "center", justifyContent: "center" },
  closeText: { color: COLOR.muted, fontSize: 24, lineHeight: 28 },
  body: { width: "100%", flexGrow: 0, flexShrink: 1, minHeight: 0 },
  content: { gap: 20 },
});
