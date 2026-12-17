import { m } from "@courriel/i18n/messages";

import { textOf } from "#/modules/compose/message-html.ts";

const wholeAddress = (href: string) =>
  URL.canParse(href) ? new URL(href).href : href;

const imageOf = (alt: string) =>
  alt === "" ? m.signature_image() : m.signature_told_image({ alt });

const titleOf = ({ title }: HTMLElement) => (title === "" ? "" : ` (${title})`);

/** A signature as text for the User to judge: unlike in a message, no address of a link is left out or cut short. */
export const toldSignature = (html: string) => {
  const page = new DOMParser().parseFromString(html, "text/html");

  for (const image of page.querySelectorAll("img")) {
    image.replaceWith(`[${imageOf(image.alt)}${titleOf(image)}]`);
  }

  for (const link of page.querySelectorAll("a")) {
    const address = wholeAddress(link.getAttribute("href") ?? "");
    link.replaceWith(...link.childNodes, `${titleOf(link)} <${address}>`);
  }

  return textOf(page.body.innerHTML);
};
