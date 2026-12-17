import { StarterKit } from "@tiptap/starter-kit";

import { HtmlSignature } from "#/modules/compose/html-signature.ts";
import { MailImage } from "#/modules/compose/mail-image.ts";

export const messageExtensions = [
  StarterKit.configure({ codeBlock: false, link: { openOnClick: false } }),
  MailImage,
  HtmlSignature,
];

export const signatureExtensions = [
  StarterKit.configure({
    code: false,
    codeBlock: false,
    link: { markdownLinks: true, openOnClick: false },
    trailingNode: false,
  }),
  MailImage,
];
