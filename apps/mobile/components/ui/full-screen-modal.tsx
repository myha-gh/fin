import { COLOR, SCREEN_LAYOUT } from "@/constants/tokens";
import { TopBar, TopBarButton } from "./top-bar";
import type { ReactNode } from "react";
import { Modal, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import ModalKeyboardView from "./modal-keyboard-view";
import ThemedText from "./themed-text";

export default function FullScreenModal({ visible, onClose, title, action, children }: {
  visible: boolean;
  onClose: () => void;
  title: string;
  action?: ReactNode;
  children: ReactNode;
}) {
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={visible} animationType="slide" presentationStyle="fullScreen"
      onRequestClose={onClose} statusBarTranslucent navigationBarTranslucent>
      <ModalKeyboardView style={styles.screen}>
        <View style={[styles.body, { paddingTop: insets.top + SCREEN_LAYOUT.paddingTop, paddingBottom: insets.bottom,
          paddingHorizontal: SCREEN_LAYOUT.paddingHorizontal + Math.max(insets.left, insets.right) }]}>
          <TopBar actions={<>
            {action}
            <TopBarButton icon="x" label="Close" onPress={onClose} />
          </>}>
            <ThemedText accessibilityRole="header" style={styles.title}>{title}</ThemedText>
          </TopBar>
          {children}
        </View>
      </ModalKeyboardView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLOR.bg },
  body: { flex: 1, width: "100%", maxWidth: 600, alignSelf: "center" },
  title: { fontSize: 22, fontWeight: "600", letterSpacing: -0.7 },
});
