import { m } from "@courriel/i18n/messages";

import { loadedApart } from "#/modules/app/loaded-apart.tsx";

/** The editor weighs as much as the rest of the app: the settings show without it. */
export const { Part: SignatureEditorPart } = loadedApart(
  async () => {
    const { SignatureEditor } =
      await import("#/modules/signature/signature-editor.tsx");

    return SignatureEditor;
  },
  {
    messages: {
      loadFailed: m.signature_load_failed,
      loading: m.signature_loading,
    },
  }
);
