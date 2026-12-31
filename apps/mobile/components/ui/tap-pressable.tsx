import { useRef } from "react";
import { Pressable, type PressableProps } from "react-native";

const TAP_SLOP = 10;

/**
 * A Pressable that ignores presses whose finger travelled. Wide rows otherwise treat a swipe
 * that the screen pager did not pick up as a tap, because the finger never leaves the row.
 */
export default function TapPressable({ onPressIn, onPress, ...props }: PressableProps) {
  const start = useRef<{ x: number; y: number } | null>(null);

  return (
    <Pressable {...props}
      onPressIn={(event) => {
        start.current = { x: event.nativeEvent.pageX, y: event.nativeEvent.pageY };
        onPressIn?.(event);
      }}
      onPress={(event) => {
        const from = start.current;
        start.current = null;
        // Keyboard and screen reader presses have no coordinates; the comparison lets them through.
        const { pageX, pageY } = event.nativeEvent;
        if (from && Math.hypot(pageX - from.x, pageY - from.y) > TAP_SLOP) return;
        onPress?.(event);
      }} />
  );
}
