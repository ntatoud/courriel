import { lazy } from "react";

/** The editor weighs as much as the rest of the app: it loads once the mail shows, before anyone writes. */
export const loadEditor = async () => {
  const { MessageEditor } =
    await import("#/modules/compose/message-editor.tsx");

  return { default: MessageEditor };
};

export const LazyEditor = lazy(loadEditor);
