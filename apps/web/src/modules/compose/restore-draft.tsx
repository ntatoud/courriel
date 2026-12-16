import { constVoid } from "effect/Function";
import { useEffect } from "react";

import { useCompose } from "#/modules/compose/compose-context.ts";
import { loadEditor } from "#/modules/compose/lazy-editor.ts";

export const RestoreDraft = ({ email }: { readonly email: string }) => {
  const { restore } = useCompose();

  useEffect(() => {
    restore(email);
    loadEditor().catch(constVoid);
  }, [email, restore]);

  return null;
};
