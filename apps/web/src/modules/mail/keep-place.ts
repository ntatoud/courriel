import { Array as Arr, Order } from "effect";

export const SCROLLER = "conversation";

const placesIn = (article: HTMLElement, scroller: HTMLElement) => {
  const origin = scroller.getBoundingClientRect().top - scroller.scrollTop;

  return new Map(
    [...article.querySelectorAll<HTMLElement>(":scope > ol > li")].map(
      (item) => {
        const { bottom, top } = item.getBoundingClientRect();

        return [item, { bottom: bottom - origin, top: top - origin }];
      }
    )
  );
};

const byShown = Arr.sortWith(
  ({
    shown,
  }: {
    readonly item: HTMLElement;
    readonly shown: number;
    readonly y: number;
  }) => shown,
  Order.flip(Order.Number)
);

/**
 * Keeps the message being read where it is on screen when one comes in above it, and while that one then grows to the
 * height of its content. Browsers do it neither at the top of the scroll nor, for Safari, anywhere.
 */
export const keepPlace = (article: HTMLElement) => {
  const scroller =
    article.closest<HTMLElement>(`[data-slot=${SCROLLER}]`) ??
    document.documentElement;

  let places = placesIn(article, scroller);
  let held: { readonly item: HTMLElement; readonly y: number } | null = null;
  let top = scroller.scrollTop;
  let height = article.offsetHeight;
  let hasRoom = false;

  scroller.style.overflowAnchor = "none";

  const makeRoomToReach = (target: number) => {
    const { clientHeight } = scroller;
    article.style.paddingBottom = `${clientHeight}px`;
    const furthest = scroller.scrollHeight - 2 * clientHeight;
    const room = target > 0 ? Math.max(0, target - furthest) : 0;
    article.style.paddingBottom = `${room}px`;
    height = article.offsetHeight;
    hasRoom = room > 0;
  };

  const isCutShort = () =>
    article.offsetHeight < height &&
    scroller.scrollTop < top &&
    scroller.scrollTop + scroller.clientHeight >= scroller.scrollHeight - 1;

  const followScroll = () => {
    if (scroller.scrollTop === top || isCutShort()) {
      return;
    }

    held = null;
    top = scroller.scrollTop;

    if (hasRoom) {
      makeRoomToReach(top);
    }
  };

  const inView = () => {
    const end = top + scroller.clientHeight;

    return [...places].flatMap(([item, place]) => {
      const shown = Math.min(place.bottom, end) - Math.max(place.top, top);

      return shown > 0 ? [{ item, shown, y: place.top - top }] : [];
    });
  };

  const anchorIn = (next: typeof places) => {
    const kept = inView().filter(({ item }) => next.has(item));

    if (held !== null && !next.has(held.item)) {
      held = null;
    }

    const isPushedDown = [...next.keys()].some(
      (item) =>
        !places.has(item) && (top > 0 || item.dataset.arrived !== undefined)
    );

    if (isPushedDown) {
      held ??= byShown(kept)[0] ?? null;
    }

    return held ?? (top > 0 ? kept[0] : undefined);
  };

  const settle = () => {
    followScroll();

    const next = placesIn(article, scroller);

    if ([...places.keys()].every((item) => next.has(item))) {
      top = scroller.scrollTop;
    }

    const anchor = anchorIn(next);
    const place = anchor && next.get(anchor.item);
    const target = anchor && place ? Math.max(0, place.top - anchor.y) : top;

    places = next;

    if (target !== scroller.scrollTop || hasRoom) {
      makeRoomToReach(target);
      scroller.scrollTop = target;
    }

    top = scroller.scrollTop;
    height = article.offsetHeight;
  };

  const observer = new ResizeObserver(settle);
  observer.observe(article);
  scroller.addEventListener("scroll", followScroll, { passive: true });

  return () => {
    observer.disconnect();
    scroller.removeEventListener("scroll", followScroll);
  };
};
