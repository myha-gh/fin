import { Category } from "@/types/entities";
import { COLOR } from "@/constants/tokens";
import { categoryPresetColors as presetColors } from "@/constants/category-colors";
import { Feather } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import React, { useEffect, useRef, useState } from "react";
import {
  TextInput,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from "react-native";
import ColorPicker, { customColorGradient, defaultCustomColor } from "./color-picker";
import Button from "./ui/button";
import FullScreenModal from "./ui/full-screen-modal";
import ThemedInput from "./ui/themed-Input";
import ThemedText from "./ui/themed-text";
import { dialogStyles as styles } from "./ui/dialog-styles";

const CATEGORY_NAME_MAX_LENGTH = 30;

interface ModalProps {
  showModal: boolean;
  onClose: () => void;
  onSave: (category: Category) => void;
  category: Category;
  editing?: boolean;
}

function CategoryModal({ category, onSave, showModal, onClose, editing = false }: ModalProps) {
  return (
    <FullScreenModal visible={showModal} onClose={onClose} title={editing ? "Edit category" : "Add category"}>
      <CategoryForm category={category} onSave={onSave} showModal={showModal} />
    </FullScreenModal>
  );
}

/** Fills a FullScreenModal: scrolling fields with Save pinned above the keyboard. */
export function CategoryForm({ category, onSave, showModal }: Pick<ModalProps, "category" | "onSave" | "showModal">) {
  const [localCategory, setLocalCategory] = useState<Category>(category);
  const [customColor, setCustomColor] = useState(false);
  const [savedCustomColor, setSavedCustomColor] = useState<string | null>(() =>
    presetColors.some(([, color]) => color === category.color) ? null : category.color,
  );
  const hasCustomColor = !presetColors.some(([, color]) => color === localCategory.color);
  const giveColor = (color: string) =>
    setLocalCategory((prev) => ({ ...prev, color }));
  const selectPreset = (color: string) => {
    giveColor(color);
    setCustomColor(false);
  };
  const selectCustom = () => {
    giveColor(savedCustomColor ?? defaultCustomColor);
    setSavedCustomColor(savedCustomColor ?? defaultCustomColor);
    setCustomColor((prev) => hasCustomColor ? !prev : true);
  };
  const changeCustomColor = (color: string) => {
    setSavedCustomColor(color);
    giveColor(color);
  };

  const nameInputRef = useRef<React.ComponentRef<typeof TextInput>>(null);

  useEffect(() => {
    if (showModal) {
      const timer = setTimeout(() => {
        nameInputRef.current?.focus();
      }, 250);
      return () => clearTimeout(timer);
    }
  }, [showModal]);

  const save = (data: Category) => {
    const name = data.name.trim();
    if (name && name.length <= CATEGORY_NAME_MAX_LENGTH) onSave({ ...data, name });
  };

  return (
    <>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={formStyles.content}>
        <View style={formStyles.fields}>
          <View style={styles.field}>
            <ThemedText style={styles.label}>Name</ThemedText>
            <ThemedInput
              accessibilityLabel="Category name"
              maxLength={CATEGORY_NAME_MAX_LENGTH}
              style={styles.input}
              ref={nameInputRef}
              placeholder="e.g. Food & drinks"
              value={localCategory.name}
              onSubmitEditing={() => save(localCategory)}
              onChangeText={(e) =>
                setLocalCategory((prev) => ({ ...prev, name: e }))
              }
            />
            <ThemedText style={{ color: COLOR.muted, fontSize: 12, textAlign: "right" }}>
              {localCategory.name.length}/{CATEGORY_NAME_MAX_LENGTH}
            </ThemedText>
          </View>
          <View style={styles.field}>
            <ThemedText style={styles.label}>Color</ThemedText>
            <View style={{ flexDirection: "row", gap: 3 }}>
              {presetColors.map(([name, color]) => (
                <Pressable key={color} accessibilityRole="button" accessibilityLabel={`${name} color`}
                  accessibilityState={{ selected: localCategory.color === color }} onPress={() => selectPreset(color)}
                  style={{ flex: 1, height: 44, alignItems: "center", justifyContent: "center", borderRadius: 8, backgroundColor: localCategory.color === color ? COLOR.elevated : "transparent" }}>
                  <View style={{ width: 22, height: 22, borderRadius: 11, backgroundColor: color }} />
                </Pressable>
              ))}
              <Pressable accessibilityRole="button" accessibilityLabel="Choose a custom color"
                accessibilityState={{ selected: hasCustomColor, expanded: customColor }}
                onPress={selectCustom}
                style={{ flex: 1, height: 44, alignItems: "center", justifyContent: "center", borderRadius: 8, backgroundColor: hasCustomColor ? COLOR.elevated : "transparent" }}>
                {savedCustomColor ? (
                  <View style={{ width: 22, height: 22, borderRadius: 11, backgroundColor: savedCustomColor, alignItems: "center", justifyContent: "center" }}>
                    <Feather name="plus" size={14} color="#FFFFFF" />
                  </View>
                ) : (
                  <LinearGradient colors={customColorGradient}
                    start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
                    style={{ width: 22, height: 22, borderRadius: 11, alignItems: "center", justifyContent: "center" }}>
                    <Feather name="plus" size={14} color="#FFFFFF" />
                  </LinearGradient>
                )}
              </Pressable>
            </View>
            <View style={{ paddingVertical: 12, display: customColor ? "flex" : "none" }}>
              <ColorPicker giveColor={changeCustomColor} />
            </View>
          </View>
          <Pressable accessibilityRole="switch" accessibilityLabel="Favourite"
            accessibilityState={{ checked: !!localCategory.favoriteAt }}
            onPress={() => setLocalCategory(({ favoriteAt, ...rest }) =>
              favoriteAt ? rest : { ...rest, favoriteAt: new Date().toISOString() })}
            style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 8, opacity: pressed ? 0.6 : 1 })}>
            <Feather name="star" size={18} color={localCategory.favoriteAt ? COLOR.text : COLOR.muted} />
            <ThemedText style={{ flex: 1 }}>Favourite</ThemedText>
            <ThemedText style={{ color: COLOR.muted, fontSize: 12 }}>
              {localCategory.favoriteAt ? "Shown first" : "Off"}
            </ThemedText>
          </Pressable>
        </View>
      </ScrollView>
      <Button disabled={!localCategory.name.trim() || localCategory.name.length > CATEGORY_NAME_MAX_LENGTH} style={[styles.save, formStyles.save]} onPress={() => save(localCategory)}>
        <ThemedText style={styles.saveText}>Save</ThemedText>
      </Button>
    </>
  );
}

export default CategoryModal;

const formStyles = StyleSheet.create({
  content: { paddingVertical: 16 },
  fields: { backgroundColor: COLOR.surface, padding: 16, borderRadius: 12, gap: 16 },
  save: { marginBottom: 12 },
});
