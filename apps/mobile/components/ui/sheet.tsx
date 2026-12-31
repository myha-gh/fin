import React, { useState } from "react";
import {
  GestureResponderEvent,
  Pressable,
  Modal as RNModal,
  ModalProps as RNModalProps,
  StyleSheet,
  ScrollView,
  View,
} from "react-native";
import ModalKeyboardView from "./modal-keyboard-view";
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
  const [availableHeight, setAvailableHeight] = useState(0);
  const insets = useSafeAreaInsets();
  const compact = availableHeight > 0 && availableHeight - insets.top - insets.bottom < 420;

  return (
    <RNModal
      {...props}
      style={style}
      animationType="slide"
      transparent={true}
      visible={showModal}
      onRequestClose={onClose}
    >
      <ModalKeyboardView style={styles.keyboard}>
        <View style={[styles.bg, { paddingTop: insets.top + (compact ? 4 : 16) }]}
          onLayout={({ nativeEvent }) => setAvailableHeight(nativeEvent.layout.height)}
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
              compact && styles.compactContainer,
              { paddingBottom: Math.max(insets.bottom, compact ? 8 : 24) },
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
              contentContainerStyle={[styles.content, compact && styles.compactContent]}
              keyboardShouldPersistTaps="handled"
            >
              {children}
            </ScrollView>
          </Pressable>
        </View>
      </ModalKeyboardView>
    </RNModal>
  );
}

export default Sheet;
