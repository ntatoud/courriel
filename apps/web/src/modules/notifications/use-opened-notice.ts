import { useRouter } from "@tanstack/react-router";
import { Option, Schema } from "effect";
import { useEffect } from "react";

const OpenedNotice = Schema.Struct({
  path: Schema.String,
  type: Schema.Literal("open-notice"),
});

const decode = Schema.decodeUnknownOption(OpenedNotice);

/** Opens what a notification is about once clicked: the service worker that showed it posts its path. */
export const useOpenedNotice = () => {
  const { history } = useRouter();

  useEffect(() => {
    const open = ({ data }: MessageEvent) => {
      const opened = decode(data);

      if (Option.isSome(opened)) {
        history.push(opened.value.path);
      }
    };

    navigator.serviceWorker?.addEventListener("message", open);

    return () => {
      navigator.serviceWorker?.removeEventListener("message", open);
    };
  }, [history]);
};
