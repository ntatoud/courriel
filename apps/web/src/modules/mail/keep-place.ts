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

const isSent = ({ dataset }: HTMLElement) => dataset.draft === undefined;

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
  let left = scroller.scrollTop;
  let hasRoom = false;

  scroller.style.overflowAnchor = "none";

  const makeRoomToReach = (top: number) => {
    const { clientHeight } = scroller;
    article.style.paddingBottom = `${clientHeight}px`;
    const furthest = scroller.scrollHeight - 2 * clientHeight;
    const room = top > 0 ? Math.max(0, top - furthest) : 0;
    article.style.paddingBottom = `${room}px`;
    hasRoom = room > 0;
  };

  const inView = (top: number) =>
    [...places].flatMap(([item, place]) =>
      place.bottom > top && place.top < top + scroller.clientHeight
        ? [{ item, y: place.top - top }]
        : []
    );

  const anchorIn = (next: typeof places, top: number) => {
    const seen = inView(top);
    const hasArrival = [...next.keys()].some((item) => !places.has(item));

    if (top !== left || (held !== null && !next.has(held.item))) {
      held = null;
    }

    if (hasArrival) {
      held ??= seen.find(({ item }) => isSent(item)) ?? null;
    }

    return held ?? (top > 0 ? seen[0] : undefined);
  };

  const settle = () => {
    const top = scroller.scrollTop;
    const next = placesIn(article, scroller);
    const anchor = anchorIn(next, top);
    const place = anchor && next.get(anchor.item);
    const target = anchor && place ? Math.max(0, place.top - anchor.y) : top;

    places = next;

    if (target !== top || hasRoom) {
      makeRoomToReach(target);
      scroller.scrollTop = target;
    }

    left = scroller.scrollTop;
  };

  const releaseRoom = () => {
    if (hasRoom && scroller.scrollTop !== left) {
      makeRoomToReach(scroller.scrollTop);
    }
  };

  const observer = new ResizeObserver(settle);
  observer.observe(article);
  scroller.addEventListener("scroll", releaseRoom, { passive: true });

  return () => {
    observer.disconnect();
    scroller.removeEventListener("scroll", releaseRoom);
  };
};
