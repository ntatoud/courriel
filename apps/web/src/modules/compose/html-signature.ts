import { Node } from "@tiptap/react";

import { SIGNATURE_CLASS } from "#/modules/compose/message-html.ts";
import { safeHtml } from "#/modules/compose/safe-html.ts";

const OPENING = `<div class="${SIGNATURE_CLASS}">`;

/** Whether a signature is HTML the User or an agent wrote, kept as it is, and not one of the formats of the editor. */
export const isHtmlSignature = (signature: string) =>
  signature.startsWith(OPENING);

/** A signature that keeps the layout of `html`, or none when nothing is left of it. */
export const htmlSignature = (html: string) => {
  const safe = safeHtml(html);

  return safe === "" ? "" : `${OPENING}${safe}</div>`;
};

// WARNING: a link followed here would take the app away, with the message being written.
const stay = (event: Event) => {
  event.preventDefault();
};

/** In a shadow root: the styles of the app would show another signature than the one a mail client does. */
export const drawHtml = (host: HTMLElement, html: string) => {
  const root = host.shadowRoot ?? host.attachShadow({ mode: "open" });
  root.innerHTML = safeHtml(html);
  host.addEventListener("click", stay);
};

export const DRAWN =
  "bg-popover text-popover-foreground overflow-auto contain-content";

/** The signature in HTML of a message being written: whole, it can be removed, not written on. */
export const HtmlSignature = Node.create({
  addAttributes() {
    return {
      html: {
        default: "",
        parseHTML: (element) => safeHtml(element.innerHTML),
        rendered: false,
      },
    };
  },

  addNodeView() {
    return ({ node }) => {
      const dom = document.createElement("div");
      dom.className = `html-signature ${DRAWN}`;
      dom.dataset.colorScheme = "light";
      drawHtml(dom, String(node.attrs.html));

      return { dom };
    };
  },

  atom: true,
  group: "block",
  name: "htmlSignature",

  parseHTML() {
    return [{ priority: 100, tag: `div.${SIGNATURE_CLASS}` }];
  },

  renderHTML({ node }) {
    // WARNING: made in the page itself, its images would load each time the message is read.
    const { body } = new DOMParser().parseFromString(
      `${OPENING}${String(node.attrs.html)}</div>`,
      "text/html"
    );

    return body.firstElementChild ?? body;
  },
});
