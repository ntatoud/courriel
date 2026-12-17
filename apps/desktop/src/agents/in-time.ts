import { once } from "node:events";

/** What `run` gives within `patience` milliseconds, `null` once they have passed or `signal` aborts: `run` is told by a signal of its own. */
export const inTime = async <Result>(
  patience: number,
  signal: AbortSignal,
  run: (closing: AbortSignal) => Promise<Result>
) => {
  signal.throwIfAborted();

  const late = new AbortController();
  const closing = AbortSignal.any([signal, late.signal]);

  const timer = setTimeout(() => {
    late.abort();
  }, patience);

  const none = async () => {
    await once(closing, "abort");

    return null;
  };

  try {
    const result = await Promise.race([run(closing), none()]);

    return closing.aborted ? null : result;
  } finally {
    clearTimeout(timer);
  }
};
