/** Tells what reads a value kept in `localStorage` that it changed: `storage` fires in the other tabs only, so this one fires `name`. */
export const keptChanges = (name: string) => ({
  announce: () => {
    globalThis.dispatchEvent(new Event(name));
  },
  subscribe: (onChange: () => void) => {
    globalThis.addEventListener(name, onChange);
    globalThis.addEventListener("storage", onChange);

    return () => {
      globalThis.removeEventListener(name, onChange);
      globalThis.removeEventListener("storage", onChange);
    };
  },
});
