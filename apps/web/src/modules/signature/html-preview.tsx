import { m } from "@courriel/i18n/messages";

import { DRAWN, drawHtml } from "#/modules/compose/html-signature.ts";

export const HtmlPreview = ({ html }: { readonly html: string }) => (
  <section
    aria-label={m.signature_preview()}
    className="flex flex-col gap-2 border-t p-3"
  >
    <p className="text-muted-foreground text-sm">{m.signature_html_kept()}</p>
    <div
      className={DRAWN}
      data-color-scheme="light"
      ref={(host) => {
        if (host !== null) {
          drawHtml(host, html);
        }
      }}
    />
  </section>
);
