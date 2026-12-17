import { useState } from "react";
import type { ReactNode } from "react";

import { useOffline } from "#/modules/offline/connection.ts";

const showFile = (file: File) => (image: HTMLImageElement) => {
  const address = URL.createObjectURL(file);
  image.src = address;

  return () => {
    URL.revokeObjectURL(address);
  };
};

/** An image, `pending` until it can be drawn whole, and `broken` when it cannot: one that failed is tried again once back online. */
export const Picture = ({
  alt,
  broken,
  className,
  pending,
  source,
}: {
  readonly alt: string;
  readonly broken: ReactNode;
  readonly className: string;
  readonly pending: ReactNode;
  readonly source: File | string;
}) => {
  const isOffline = useOffline();
  const [wasOffline, setWasOffline] = useState(isOffline);
  const [state, setState] = useState<"broken" | "pending" | "shown">("pending");

  if (isOffline !== wasOffline) {
    setWasOffline(isOffline);

    if (state === "broken" && !isOffline) {
      setState("pending");
    }
  }

  return (
    <>
      {state === "broken" ? broken : null}
      {state === "pending" ? pending : null}
      {state === "broken" ? null : (
        <img
          {...(source instanceof File
            ? { ref: showFile(source) }
            : { src: source })}
          alt={alt}
          className={className}
          draggable={false}
          hidden={state === "pending"}
          onError={() => {
            setState("broken");
          }}
          onLoad={() => {
            setState("shown");
          }}
        />
      )}
    </>
  );
};
