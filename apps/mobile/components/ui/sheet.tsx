import React from "react";
import {
  KeyboardAvoidingView,
  GestureResponderEvent,
  Platform,
  Pressable,
  Modal as RNModal,
  ModalProps as RNModalProps,
  StyleSheet,
  ScrollView,
  View,
  useWindowDimensions,
} from "react-native";
import ThemedText from "./themed-text";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { sheetStyles as styles } from "./sheet-styles";

interface SheetProps extends RNModalProps {
  showModal: boolean;
  onClose: () => void;
  title: string;
  onInteractionStart?: (event: GestureResponderEvent) => void;
}

function Sheet({ onClose, showModal, title, style, children, onInteractionStart, ...props }: SheetProps) {
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();

  return (
    <RNModal
      {...props}
      style={[style, { flex: 1, width, height, alignItems: "stretch" }]}
      animationType="slide"
      transparent={true}
      visible={showModal}
      onRequestClose={onClose}
    >
      <KeyboardAvoidingView
        style={[styles.keyboard, { width, height }]}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <View style={[styles.bg, { width }]}
          onStartShouldSetResponderCapture={(event) => {
            onInteractionStart?.(event);
            return false;
          }}>
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={onClose}
            accessibilityRole="button"
            accessibilityLabel="Dismiss sheet"
          />
          <Pressable
            accessibilityViewIsModal
            onPress={(e) => e.stopPropagation()}
            style={[
              styles.container,
              { width, maxHeight: height - insets.top - 16, paddingBottom: Math.max(insets.bottom, 24) },
            ]}
          >
            <View style={styles.header}>
              <ThemedText style={styles.title}>{title}</ThemedText>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Close sheet"
                onPress={onClose}
                style={({ pressed }) => [styles.close, pressed && { opacity: 0.6 }]}
              >
                <ThemedText style={styles.closeText}>×</ThemedText>
              </Pressable>
            </View>
            <ScrollView
              style={styles.body}
              contentContainerStyle={styles.content}
              keyboardShouldPersistTaps="handled"
            >
              {children}
            </ScrollView>
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </RNModal>
  );
}

export default Sheet;
