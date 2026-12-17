import { api } from "#/lib/api.ts";
import { adoptDraft } from "#/modules/compose/kept-draft.ts";
import { adoptSignature } from "#/modules/compose/signature.ts";

const options = api.mail.accounts.queryOptions();

/** The connected accounts. What this device kept for the only one there was goes to it before anything reads it. */
export const accountsQuery = () => ({
  ...options,
  queryFn: async ({ signal }: { readonly signal: AbortSignal }) => {
    const accounts = await api.mail.accounts.fetch(undefined, { signal });
    const [first] = accounts;

    if (first !== undefined) {
      adoptDraft();
      adoptSignature(first.email);
    }

    return accounts;
  },
});
