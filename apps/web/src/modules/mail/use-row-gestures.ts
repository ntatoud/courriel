import { useRef } from "react";
import type { MouseEvent, PointerEvent } from "react";

import {
  project,
  rubberband,
  spring,
  trailFrom,
} from "#/modules/mail/row-physics.ts";

const HOLD_MS = 450;
const SLOP_PX = 10;
const ACT_PX = 96;
const ARMED_BUZZ_MS = 10;
const NEARLY_GONE = 0.15;
const STILL = "(prefers-reduced-motion: reduce)";

type Side = "left" | "right";

interface Touch {
  hold: number;
  isOurs: boolean;
  offset: number;
  shift: number;
  readonly trail: ReturnType<typeof trailFrom>;
  readonly x: number;
  readonly y: number;
}

interface Gesture {
  isClickOurs: boolean;
  motion: ReturnType<typeof spring> | null;
  touch: Touch | null;
}

const sideOf = (offset: number) => (offset < 0 ? "left" : "right");

const place = (row: HTMLElement, offset: number, sides: readonly Side[]) => {
  const side = sideOf(offset);
  row.dataset.swiping = sides.includes(side) ? side : "none";
  row.style.setProperty("--swipe", `${offset}px`);
};

const arm = (row: HTMLElement, isArmed: boolean) => {
  if (isArmed === (row.dataset.armed !== undefined)) {
    return;
  }

  if (isArmed) {
    row.dataset.armed = "";

    if ("vibrate" in navigator) {
      navigator.vibrate(ARMED_BUZZ_MS);
    }
  } else {
    delete row.dataset.armed;
  }
};

const clear = (row: HTMLElement) => {
  delete row.dataset.swiping;
  delete row.dataset.armed;
  row.style.removeProperty("--swipe");
};

/**
 * A finger on a row: swiped, or flicked, far enough to a side of `sides`, it calls `onSwipe`; held still, `onHold`. The
 * row follows the finger through `--swipe` and `data-swiping`, without a render, resists to a side it has nothing on,
 * shows with `data-armed` that letting go acts, and can be caught again on its way. The tap that ends a gesture opens
 * nothing.
 */
export const useRowGestures = ({
  onHold,
  onSwipe,
  sides,
}: {
  readonly onHold: () => void;
  readonly onSwipe: (side: Side) => void;
  readonly sides: readonly Side[];
}) => {
  const gesture = useRef<Gesture>({
    isClickOurs: false,
    motion: null,
    touch: null,
  });

  const rest = (row: HTMLElement) => {
    gesture.current.motion = null;
    clear(row);
  };

  const goHome = (row: HTMLElement, from: number, velocity: number) => {
    if (from === 0 || window.matchMedia(STILL).matches) {
      rest(row);

      return;
    }

    gesture.current.motion = spring({
      from,
      onFrame: (x) => {
        place(row, x, sides);
      },
      onRest: () => {
        rest(row);
      },
      to: 0,
      velocity,
    });
  };

  const leave = (row: HTMLElement, from: number, velocity: number) => {
    const side = sideOf(from);
    const width = row.offsetWidth;

    if (window.matchMedia(STILL).matches) {
      rest(row);
      onSwipe(side);

      return;
    }

    gesture.current.motion = spring({
      from,
      isThere: (left) => left < width * NEARLY_GONE,
      onFrame: (x) => {
        place(row, x, sides);
      },
      onRest: () => {
        onSwipe(side);
        arm(row, false);
        goHome(row, side === "left" ? -width : width, 0);
      },
      to: side === "left" ? -width : width,
      velocity,
    });
  };

  const letGo = (row: HTMLElement, { offset, trail }: Touch, now: number) => {
    const velocity = trail.velocity(now);
    const aim = offset + project(velocity);

    if (
      sides.includes(sideOf(offset)) &&
      sideOf(aim) === sideOf(offset) &&
      Math.abs(aim) >= ACT_PX
    ) {
      leave(row, offset, velocity);
    } else {
      arm(row, false);
      goHome(row, offset, velocity);
    }
  };

  const follow = (row: HTMLElement, held: Touch, across: number) => {
    const wanted = across + held.shift;
    const isOffered = sides.includes(sideOf(wanted));
    held.offset = isOffered ? wanted : rubberband(wanted, row.offsetWidth);
    place(row, held.offset, sides);
    arm(row, isOffered && Math.abs(wanted) >= ACT_PX);
  };

  const end = (row: HTMLElement, now: number | null) => {
    const { touch } = gesture.current;
    window.clearTimeout(touch?.hold);
    gesture.current.touch = null;

    if (touch === null || !touch.isOurs) {
      return;
    }

    gesture.current.isClickOurs = true;

    if (now === null) {
      arm(row, false);
      goHome(row, touch.offset, 0);
    } else {
      letGo(row, touch, now);
    }
  };

  return {
    onClickCapture: (event: MouseEvent) => {
      if (gesture.current.isClickOurs) {
        event.preventDefault();
        event.stopPropagation();
        gesture.current.isClickOurs = false;
      }
    },
    onContextMenu: (event: MouseEvent) => {
      if (gesture.current.touch !== null || gesture.current.isClickOurs) {
        event.preventDefault();
      }
    },
    onPointerCancel: ({ currentTarget }: PointerEvent<HTMLElement>) => {
      end(currentTarget, null);
    },
    onPointerDown: ({
      clientX,
      clientY,
      isPrimary,
      pointerType,
      timeStamp,
    }: PointerEvent<HTMLElement>) => {
      gesture.current.isClickOurs = false;

      if (pointerType !== "touch" || !isPrimary) {
        return;
      }

      const caught = gesture.current.motion?.stop() ?? 0;
      const isCaught = gesture.current.motion !== null;
      gesture.current.motion = null;

      gesture.current.touch = {
        hold: isCaught
          ? 0
          : window.setTimeout(() => {
              gesture.current.isClickOurs = true;
              gesture.current.touch = null;
              onHold();
            }, HOLD_MS),
        isOurs: isCaught,
        offset: caught,
        shift: caught,
        trail: trailFrom(clientX, timeStamp),
        x: clientX,
        y: clientY,
      };
    },
    onPointerMove: ({
      clientX,
      clientY,
      currentTarget,
      timeStamp,
    }: PointerEvent<HTMLElement>) => {
      const { touch } = gesture.current;

      if (touch === null) {
        return;
      }

      const across = clientX - touch.x;
      touch.trail.add(clientX, timeStamp);

      if (!touch.isOurs && Math.hypot(across, clientY - touch.y) > SLOP_PX) {
        window.clearTimeout(touch.hold);

        if (
          sides.length > 0 &&
          Math.abs(across) > Math.abs(clientY - touch.y)
        ) {
          touch.isOurs = true;
          touch.shift = -Math.sign(across) * SLOP_PX;
        }
      }

      if (touch.isOurs) {
        follow(currentTarget, touch, across);
      }
    },
    onPointerUp: ({ currentTarget, timeStamp }: PointerEvent<HTMLElement>) => {
      end(currentTarget, timeStamp);
    },
  };
};
