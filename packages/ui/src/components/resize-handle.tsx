"use client";

import { cn } from "cn";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { KeyboardEvent, PointerEvent } from "react";

const WIDTH = "--panel-width";
const STEP_PX = 16;
const PRESS_PX = 3;

interface Drag {
  readonly panel: HTMLElement;
  readonly pressedAt: number;
  readonly startWidth: number;
  width: number | null;
}

const setWidth = (panel: HTMLElement, width: number | null) => {
  if (width === null) {
    panel.style.removeProperty(WIDTH);
  } else {
    panel.style.setProperty(WIDTH, `${width}px`);
  }
};

/**
 * The right edge of the positioned element it is in, to drag or to move with the arrows. The classes of that element take
 * the width from `--panel-width`, with one of their own while `width` is `null`. A drag changes that variable alone, and
 * `onResize` gets the width once let go; Escape puts it back.
 */
export function ResizeHandle({
  className,
  label,
  max,
  min,
  onPress,
  onResize,
  width,
}: {
  className?: string;
  label: string;
  max: number;
  min: number;
  /** Pressed without a drag, or with Enter. */
  onPress?: () => void;
  onResize: (width: number) => void;
  width: number | null;
}) {
  const clamp = (next: number) =>
    Math.round(Math.min(Math.max(next, min), max));

  const drag = useRef<Drag | null>(null);
  const handle = useRef<HTMLDivElement>(null);
  const [measured, setMeasured] = useState<number | null>(null);
  const shown = clamp(measured ?? min);

  useLayoutEffect(() => {
    const panel = handle.current?.parentElement;

    if (panel) {
      setWidth(panel, width);
    }
  }, [width]);

  useEffect(() => {
    const panel = handle.current?.parentElement;

    const observer = new ResizeObserver(() => {
      setMeasured(panel?.offsetWidth ?? null);
    });

    if (panel) {
      observer.observe(panel);
    }

    return () => {
      observer.disconnect();
    };
  }, []);

  const end = () => {
    const ended = drag.current;
    drag.current = null;
    delete ended?.panel.dataset["resizing"];

    return ended;
  };

  const cancel = () => {
    const ended = end();

    if (ended !== null) {
      setWidth(ended.panel, width);
    }
  };

  const onPointerDown = (event: PointerEvent<HTMLElement>) => {
    const panel = event.currentTarget.parentElement;

    if (event.button !== 0 || panel === null) {
      return;
    }

    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = {
      panel,
      pressedAt: event.clientX,
      startWidth: panel.offsetWidth,
      width: null,
    };
  };

  const onPointerMove = (event: PointerEvent<HTMLElement>) => {
    const { current } = drag;

    if (current === null) {
      return;
    }

    const moved = event.clientX - current.pressedAt;

    if (current.width === null && Math.abs(moved) < PRESS_PX) {
      return;
    }

    current.width = clamp(current.startWidth + moved);
    current.panel.dataset["resizing"] = "";
    setWidth(current.panel, current.width);
  };

  const onPointerUp = () => {
    const ended = end();

    if (ended === null) {
      return;
    }

    if (ended.width === null) {
      onPress?.();
    } else {
      onResize(clamp(ended.panel.offsetWidth));
    }
  };

  const onKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    if (event.key === "Escape" && drag.current !== null) {
      event.stopPropagation();
      cancel();

      return;
    }

    if (event.key === "Enter") {
      onPress?.();

      return;
    }

    const current = clamp(
      event.currentTarget.parentElement?.offsetWidth ?? shown
    );

    const next = new Map([
      ["ArrowLeft", current - STEP_PX],
      ["ArrowRight", current + STEP_PX],
      ["End", max],
      ["Home", min],
    ]).get(event.key);

    if (next !== undefined) {
      event.preventDefault();
      onResize(clamp(next));
    }
  };

  return (
    <div
      aria-label={label}
      aria-orientation="vertical"
      aria-valuemax={max}
      aria-valuemin={min}
      aria-valuenow={shown}
      className={cn(
        "hover:after:bg-border focus-visible:after:bg-ring active:after:bg-ring absolute inset-y-0 -right-2 z-20 hidden w-3 cursor-col-resize touch-none outline-none select-none after:absolute after:inset-y-0 after:left-0.5 after:w-0.5 after:transition-colors pointer-fine:block",
        className
      )}
      data-slot="resize-handle"
      onKeyDown={onKeyDown}
      onPointerCancel={cancel}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      ref={handle}
      role="separator"
      tabIndex={0}
      title={label}
    />
  );
}
