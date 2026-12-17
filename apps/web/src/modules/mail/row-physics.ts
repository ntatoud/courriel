const RESPONSE_S = 0.3;
const ANGULAR = (2 * Math.PI) / RESPONSE_S;
const MS = 1000;
const REST_PX = 0.5;
const REST_SPEED = 20;
const DECELERATION = 0.99;
const STIFFNESS = 0.55;
const TRAIL_MS = 100;
const FRAME_MS = 16;

/** Where something let go of at `velocity`, in px/s, would come to rest, from where it is: what a flick aims at. */
export const project = (velocity: number) =>
  ((velocity / MS) * DECELERATION) / (1 - DECELERATION);

/** How far something follows a finger past where it can go: less and less, never as far as `size`. */
export const rubberband = (past: number, size: number) =>
  (past * size * STIFFNESS) / (size + STIFFNESS * Math.abs(past));

/**
 * The last places of a finger, which tell its `velocity` in px/s when it lets go: none for one held still before, or seen
 * for less than a frame.
 */
export const trailFrom = (x: number, at: number) => {
  let places = [{ at, x }];

  return {
    add: (to: number, now: number) => {
      places = [
        ...places.filter((place) => now - place.at < TRAIL_MS),
        { at: now, x: to },
      ];
    },
    velocity: (now: number) => {
      const recent = places.filter((place) => now - place.at < TRAIL_MS);
      const [first] = recent;
      const last = recent.at(-1);

      if (
        first === undefined ||
        last === undefined ||
        last.at - first.at < FRAME_MS
      ) {
        return 0;
      }

      return ((last.x - first.x) / (last.at - first.at)) * MS;
    },
  };
};

/**
 * Moves from `from` to `to`, starting at `velocity`, on a spring that never bounces by itself. It is never in the way:
 * `stop` leaves it where it is and says where.
 */
export const spring = ({
  from,
  isThere = (left, speed) => left < REST_PX && speed < REST_SPEED,
  onFrame,
  onRest,
  to,
  velocity,
}: {
  readonly from: number;
  readonly isThere?: (left: number, speed: number) => boolean;
  readonly onFrame: (x: number) => void;
  readonly onRest: () => void;
  readonly to: number;
  readonly velocity: number;
}) => {
  const start = performance.now();
  const away = from - to;
  const pull = velocity + ANGULAR * away;
  let x = from;
  let frame = 0;

  const move = () => {
    const t = (performance.now() - start) / MS;
    const decay = Math.exp(-ANGULAR * t);
    const left = (away + pull * t) * decay;
    const speed = pull * decay - ANGULAR * left;
    x = to + left;

    if (isThere(Math.abs(left), Math.abs(speed))) {
      onRest();

      return;
    }

    onFrame(x);
    frame = requestAnimationFrame(move);
  };

  frame = requestAnimationFrame(move);

  return {
    stop: () => {
      cancelAnimationFrame(frame);

      return x;
    },
  };
};
