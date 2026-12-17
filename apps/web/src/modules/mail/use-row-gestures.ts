import { useRef } from "react";
import type { MouseEvent, PointerEvent } from "react";

const HOLD_MS = 450;
const SLOP_PX = 10;
const ACT_PX = 96;

type Side = "left" | "right";

interface Touch {
  hold: number;
  isOurs: boolean;
  offset: number;
  readonly x: number;
  readonly y: number;
}

interface Gesture {
  isClickOurs: boolean;
  touch: Touch | null;
}

/**
 * A finger on a row: swiped far enough to a side of `sides`, it calls `onSwipe`; held still, `onHold`. The row follows
 * the finger through `--swipe` and `data-swiping`, without a render, and the tap that ends a gesture opens nothing.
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
  const gesture = useRef<Gesture>({ isClickOurs: false, touch: null });

  const settle = (row: HTMLElement) => {
    window.clearTimeout(gesture.current.touch?.hold);
    gesture.current.touch = null;
    delete row.dataset.swiping;
    row.style.removeProperty("--swipe");
  };

  const follow = (row: HTMLElement, held: Touch, offset: number) => {
    const side = offset < 0 ? "left" : "right";
    held.offset = sides.includes(side) ? offset : 0;
    row.dataset.swiping = side;
    row.style.setProperty("--swipe", `${held.offset}px`);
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
      settle(currentTarget);
    },
    onPointerDown: ({
      clientX,
      clientY,
      isPrimary,
      pointerType,
    }: PointerEvent<HTMLElement>) => {
      gesture.current.isClickOurs = false;

      if (pointerType !== "touch" || !isPrimary) {
        return;
      }

      gesture.current.touch = {
        hold: window.setTimeout(() => {
          gesture.current.isClickOurs = true;
          gesture.current.touch = null;
          onHold();
        }, HOLD_MS),
        isOurs: false,
        offset: 0,
        x: clientX,
        y: clientY,
      };
    },
    onPointerMove: ({
      clientX,
      clientY,
      currentTarget,
    }: PointerEvent<HTMLElement>) => {
      const { touch } = gesture.current;

      if (touch === null) {
        return;
      }

      const across = clientX - touch.x;

      if (Math.hypot(across, clientY - touch.y) > SLOP_PX) {
        window.clearTimeout(touch.hold);
        touch.isOurs ||= Math.abs(across) > Math.abs(clientY - touch.y);
      }

      if (touch.isOurs) {
        follow(currentTarget, touch, across);
      }
    },
    onPointerUp: ({ currentTarget }: PointerEvent<HTMLElement>) => {
      const { isOurs = false, offset = 0 } = gesture.current.touch ?? {};

      settle(currentTarget);
      gesture.current.isClickOurs ||= isOurs;

      if (Math.abs(offset) >= ACT_PX) {
        onSwipe(offset < 0 ? "left" : "right");
      }
    },
  };
};
