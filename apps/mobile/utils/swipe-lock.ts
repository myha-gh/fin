// Lets a horizontally swipeable row claim a touch before the screen pager does.
// The pager captures horizontal drags on its parent, so it must be told to stand down.
let locked = false;

export const swipeLock = {
  /** Called by the root at the start of every touch so a stale lock never survives. */
  reset() { locked = false; },
  /** Called by a swipeable row when a touch starts on it. */
  claim() { locked = true; },
  isClaimed() { return locked; },
};
