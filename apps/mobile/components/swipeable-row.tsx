import { Feather } from "@expo/vector-icons";
import { COLOR } from "@/constants/tokens";
import { swipeLock } from "@/utils/swipe-lock";
import { ReactNode, useEffect, useMemo, useRef, useState } from "react";
import { Animated, PanResponder, Pressable, StyleSheet, View } from "react-native";
import ThemedText from "./ui/themed-text";

const ACTION_WIDTH = 84;
const DRAG_THRESHOLD = 8;
const FULL_SWIPE_RATIO = 0.6;
const FLING_VELOCITY = 0.5;

type Props = {
  children: ReactNode;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onDelete: () => void;
  deleteLabel: string;
};

/** A row that reveals a trailing Delete action when swiped left; a long swipe deletes at once. */
export default function SwipeableRow({ children, open, onOpenChange, onDelete, deleteLabel }: Props) {
  const [translateX] = useState(() => new Animated.Value(0));
  const [width, setWidth] = useState(0);
  const position = useRef(0);
  const dragStart = useRef(0);
  const deleting = useRef(false);

  useEffect(() => {
    const listener = translateX.addListener(({ value }) => { position.current = value; });
    return () => translateX.removeListener(listener);
  }, [translateX]);

  const settle = (toValue: number, onDone?: () => void) => {
    Animated.spring(translateX, {
      toValue, stiffness: 320, damping: 32, mass: 1, overshootClamping: true, useNativeDriver: true,
    }).start(({ finished }) => { if (finished) onDone?.(); });
  };

  const remove = () => {
    if (deleting.current) return;
    deleting.current = true;
    Animated.timing(translateX, { toValue: -Math.max(width, ACTION_WIDTH) - ACTION_WIDTH, duration: 180, useNativeDriver: true })
      .start(() => onDelete());
  };

  useEffect(() => {
    if (!deleting.current) settle(open ? -ACTION_WIDTH : 0);
    // settle only depends on the stable animated value.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  // Gesture callbacks read the latest position and props through refs and closures.
  // eslint-disable-next-line react-hooks/refs
  const pan = useMemo(() => PanResponder.create({
    onMoveShouldSetPanResponderCapture: (_, gesture) => {
      if (deleting.current || gesture.numberActiveTouches !== 1) return false;
      const horizontal = Math.abs(gesture.dx) > DRAG_THRESHOLD && Math.abs(gesture.dx) > Math.abs(gesture.dy) * 1.5;
      return horizontal && (gesture.dx < 0 || position.current < 0);
    },
    onPanResponderTerminationRequest: () => false,
    onPanResponderGrant: () => {
      dragStart.current = position.current;
      translateX.stopAnimation((value) => { dragStart.current = value; });
    },
    onPanResponderMove: (_, gesture) => {
      translateX.setValue(Math.min(0, Math.max(-width, dragStart.current + gesture.dx)));
    },
    onPanResponderRelease: (_, gesture) => {
      if (width > 0 && -position.current > width * FULL_SWIPE_RATIO) {
        remove();
        return;
      }
      const shouldOpen = gesture.vx < -FLING_VELOCITY
        || (gesture.vx <= FLING_VELOCITY && -position.current > ACTION_WIDTH / 2);
      settle(shouldOpen ? -ACTION_WIDTH : 0);
      onOpenChange(shouldOpen);
    },
    onPanResponderTerminate: () => {
      const shouldOpen = -position.current > ACTION_WIDTH / 2;
      settle(shouldOpen ? -ACTION_WIDTH : 0);
      onOpenChange(shouldOpen);
    },
    // remove/settle only close over stable values and the measured width.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }), [translateX, width, onOpenChange]);

  return (
    <View style={styles.clip} onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
      onTouchStart={swipeLock.claim} onPointerDown={swipeLock.claim} {...pan.panHandlers}>
      <Animated.View style={{ transform: [{ translateX }] }}>
        {children}
        <Pressable accessibilityRole="button" accessibilityLabel={deleteLabel} onPress={remove}
          style={({ pressed }) => [styles.action, pressed && { opacity: 0.8 }]}>
          <Feather name="trash-2" size={16} color={COLOR.onDanger} />
          <ThemedText style={styles.actionText}>Delete</ThemedText>
        </Pressable>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  clip: { overflow: "hidden", borderRadius: 10 },
  action: {
    position: "absolute",
    top: 4,
    bottom: 4,
    right: -ACTION_WIDTH,
    width: ACTION_WIDTH - 8,
    borderRadius: 10,
    backgroundColor: COLOR.danger,
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
  },
  actionText: { color: COLOR.onDanger, fontSize: 12, fontWeight: "600" },
});
