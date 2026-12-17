import type { FetchMessageObject } from "imapflow";

// WARNING: a header may come twice, and whoever receives a message adds theirs on top: only the first is sure to be Gmail's.
export const headerOf = ({ headers }: FetchMessageObject, wanted: string) =>
  (headers ?? Buffer.alloc(0))
    .toString("utf-8")
    .replaceAll(/\r?\n[\t ]+/gu, " ")
    .split(/\r?\n/u)
    .flatMap((line) => {
      const [name = "", ...value] = line.split(":");

      return name.toLowerCase() === wanted ? [value.join(":").trim()] : [];
    })[0] ?? "";
