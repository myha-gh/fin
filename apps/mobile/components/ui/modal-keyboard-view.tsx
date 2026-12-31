import { isRunningInExpoGo } from "expo";
import { KeyboardAvoidingView, Platform, View, type ViewProps } from "react-native";

// Android Expo Go already reserves the keyboard inset for modal content.
// In Fin's native builds the modal extends behind the keyboard.
const hostHandlesKeyboard = Platform.OS === "web" || (Platform.OS === "android" && isRunningInExpoGo());

export default function ModalKeyboardView({ children, style }: Pick<ViewProps, "children" | "style">) {
  if (hostHandlesKeyboard) return <View style={style}>{children}</View>;
  return <KeyboardAvoidingView style={style} behavior="padding">{children}</KeyboardAvoidingView>;
}
