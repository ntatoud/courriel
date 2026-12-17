import { lazy } from "react";

/** The editor weighs as much as the rest of the app: the settings show without it. */
export const LazySignatureEditor = lazy(async () => {
  const { SignatureEditor } =
    await import("#/modules/signature/signature-editor.tsx");

  return { default: SignatureEditor };
});
