import { describe, expect, it } from "vite-plus/test";

import { paraglideMiddleware } from "#/paraglide/server.js";
import { resolveMessage } from "#/resolve-message.ts";
import type { MessageParams } from "#/resolve-message.ts";

const resolvedDuring = async (
  headers: Readonly<Record<string, string>>,
  message: string,
  params?: MessageParams
) => {
  let resolved = "";

  await paraglideMiddleware(
    new Request("https://courriel.localhost/", { headers }),
    () => {
      resolved = resolveMessage(message, params);

      return new Response();
    }
  );

  return resolved;
};

describe(resolveMessage, () => {
  it("words the key a contract check names, with its values", () => {
    expect(resolveMessage("validation_too_long", { max: 256 })).toBe(
      "Keep it to 256 characters."
    );
  });

  it("keeps text the app already wrote", () => {
    expect(resolveMessage("Could not save. Try again.")).toBe(
      "Could not save. Try again."
    );
  });

  it("words it in French for a request whose language cookie says so", async () => {
    await expect(
      resolvedDuring({ cookie: "language=fr" }, "validation_too_short", {
        min: 12,
      })
    ).resolves.toBe("Écrivez au moins 12 caractères.");
  });

  it("follows Accept-Language without a cookie, and the cookie over it", async () => {
    await expect(
      resolvedDuring(
        { "accept-language": "fr-FR,fr;q=0.9" },
        "validation_required"
      )
    ).resolves.toBe("Remplissez ce champ.");
    await expect(
      resolvedDuring(
        { "accept-language": "fr-FR", cookie: "language=en" },
        "validation_required"
      )
    ).resolves.toBe("Fill in this field.");
  });
});
