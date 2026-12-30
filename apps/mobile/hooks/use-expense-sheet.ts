import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Animated, BackHandler, NativeScrollEvent, NativeSyntheticEvent, PanResponder, Platform, ScrollView, View,
} from "react-native";

const DRAG_THRESHOLD = 10;
const FLING_VELOCITY = 0.5;
// How far (ms of velocity) a hand-driven list scroll keeps gliding after release.
const LIST_GLIDE = 300;

/**
 * `collapsedHeight` is how much of the sheet stays visible when collapsed (its
 * header plus the bottom inset). The sheet rests just below the overview, but
 * never lower than that, so it covers the overview only when it cannot fit.
 */
export function useExpenseSheet(overviewHeight: number, viewportHeight: number, collapsedHeight: number, dialogOpen: boolean) {
  const sheetTravel = Math.max(0, Math.min(overviewHeight, viewportHeight - collapsedHeight));
  const [scrollY] = useState(() => new Animated.Value(0));
  const [expensesExpanded, setExpensesExpanded] = useState(false);
  const expenseSheet = useRef<View>(null);
  const expenseList = useRef<ScrollView>(null);
  const sheetPosition = useRef(0);
  const dragStart = useRef(0);
  const listOffset = useRef(0);
  // True while the current touch began on the sheet header, which can always drag the sheet.
  const touchOnHeader = useRef(false);
  // Native ScrollViews claim a vertical drag before JS can, so while the list rests at its top
  // its native scrolling is off and this sheet's gesture handles the touch instead: a pull down
  // moves the sheet, a push up scrolls the list by hand. Native scrolling resumes past the top.
  const [listAtTop, setListAtTop] = useState(true);
  const dragMode = useRef<"sheet" | "list">("sheet");
  const listDragStart = useRef(0);

  useEffect(() => {
    const listener = scrollY.addListener(({ value }) => {
      sheetPosition.current = value;
    });
    return () => scrollY.removeListener(listener);
  }, [scrollY]);

  const settleSheet = useCallback((expanded: boolean) => {
    setExpensesExpanded(false);
    if (!expanded) {
      expenseList.current?.scrollTo({ y: 0, animated: false });
      listOffset.current = 0;
      setListAtTop(true);
    }
    Animated.spring(scrollY, {
      toValue: expanded ? sheetTravel : 0,
      stiffness: 260,
      damping: 28,
      mass: 1,
      overshootClamping: true,
      useNativeDriver: true,
    }).start(({ finished }) => {
      if (finished) setExpensesExpanded(expanded);
    });
  }, [scrollY, sheetTravel, setListAtTop]);

  // Gesture callbacks need the latest animated position and scroll offset.
  // eslint-disable-next-line react-hooks/refs
  const sheetGesture = useMemo(() => PanResponder.create({
    onMoveShouldSetPanResponderCapture: (_, gesture) => {
      if (dialogOpen || gesture.numberActiveTouches !== 1) return false;
      const verticalDrag = Math.abs(gesture.dy) > DRAG_THRESHOLD
        && Math.abs(gesture.dy) > Math.abs(gesture.dx) * 1.5;
      if (!verticalDrag) return false;
      const listAtStart = listOffset.current <= 0;
      if (sheetPosition.current < sheetTravel - 1
        || (gesture.dy > 0 && (touchOnHeader.current || listAtStart))) {
        dragMode.current = "sheet";
        return true;
      }
      if (gesture.dy < 0 && listAtStart && !touchOnHeader.current && Platform.OS !== "web") {
        dragMode.current = "list";
        return true;
      }
      return false;
    },
    onPanResponderGrant: () => {
      if (dragMode.current === "list") {
        listDragStart.current = listOffset.current;
        return;
      }
      dragStart.current = sheetPosition.current;
      scrollY.stopAnimation((value) => {
        dragStart.current = value;
      });
      setExpensesExpanded(false);
    },
    onPanResponderMove: (_, gesture) => {
      if (dragMode.current === "list") {
        expenseList.current?.scrollTo({ y: Math.max(0, listDragStart.current - gesture.dy), animated: false });
        return;
      }
      scrollY.setValue(Math.max(0, Math.min(sheetTravel, dragStart.current - gesture.dy)));
    },
    onPanResponderRelease: (_, gesture) => {
      if (dragMode.current === "list") {
        const y = Math.max(0, listDragStart.current - gesture.dy - gesture.vy * LIST_GLIDE);
        expenseList.current?.scrollTo({ y, animated: true });
        return;
      }
      const expanded = Math.abs(gesture.vy) > FLING_VELOCITY
        ? gesture.vy < 0
        : sheetPosition.current > sheetTravel / 2;
      settleSheet(expanded);
    },
    onPanResponderTerminate: () => {
      if (dragMode.current === "sheet") settleSheet(sheetPosition.current > sheetTravel / 2);
    },
  }), [dialogOpen, scrollY, settleSheet, sheetTravel]);

  useEffect(() => {
    if (!expensesExpanded) return;
    const subscription = BackHandler.addEventListener("hardwareBackPress", () => {
      settleSheet(false);
      return true;
    });
    return () => subscription.remove();
  }, [expensesExpanded, settleSheet]);

  const onListScroll = useCallback((event: NativeSyntheticEvent<NativeScrollEvent>) => {
    const y = event.nativeEvent.contentOffset.y;
    listOffset.current = y;
    setListAtTop(y <= 0.5);
  }, [setListAtTop]);
  const listScrollEnabled = expensesExpanded && (Platform.OS === "web" || !listAtTop);

  const headerTouchHandlers = useMemo(() => ({
    onTouchStart: () => { touchOnHeader.current = true; },
  }), []);
  const sheetTouchHandlers = useMemo(() => ({
    onTouchStartCapture: () => { touchOnHeader.current = false; },
  }), []);

  useEffect(() => {
    if (Platform.OS !== "web") return;
    const element = expenseSheet.current as unknown as HTMLElement | null;
    if (!element) return;

    const onWheel = (event: WheelEvent) => {
      if (Math.abs(event.deltaY) <= Math.abs(event.deltaX)) return;
      if (!expensesExpanded || (event.deltaY < 0 && listOffset.current <= 0)) {
        event.preventDefault();
        settleSheet(event.deltaY > 0);
      }
    };
    element.addEventListener("wheel", onWheel, { passive: false });
    return () => element.removeEventListener("wheel", onWheel);
  }, [expensesExpanded, settleSheet]);

  return {
    scrollY, expenseSheet, expenseList, expensesExpanded, sheetTravel, sheetGesture, settleSheet,
    headerTouchHandlers, sheetTouchHandlers, onListScroll, listScrollEnabled,
  };
}
