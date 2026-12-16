import { Predicate } from "effect";
import type { FetchMessageObject, MessageAddressObject } from "imapflow";
import PostalMime from "postal-mime";
import type { Address, Attachment } from "postal-mime";

import { Message } from "@courriel/contracts/mail/message";
import { MessageSummary } from "@courriel/contracts/mail/message-summary";

const validDate = (date: Date | string | undefined) => {
  const parsed = new Date(date ?? Number.NaN);

  return Number.isNaN(parsed.getTime()) ? null : parsed;
};

const senderOf = ([from]: readonly MessageAddressObject[] = []) =>
  from === undefined
    ? null
    : { address: from.address ?? "", name: from.name ?? "" };

const headerOf = ({ envelope, internalDate, uid }: FetchMessageObject) => ({
  date: validDate(envelope?.date) ?? validDate(internalDate),
  from: senderOf(envelope?.from),
  subject: envelope?.subject ?? "",
  uid,
});

export const summaryOf = (fetched: FetchMessageObject) =>
  MessageSummary.make({
    ...headerOf(fetched),
    read: fetched.flags?.has(String.raw`\Seen`) ?? false,
  });

const people = (addresses: readonly Address[] | undefined) =>
  (addresses ?? []).flatMap((each) =>
    (each.group ?? [each]).map(({ address, name }) => ({
      address: address ?? "",
      name,
    }))
  );

const isEmbedded = ({ contentId, disposition, related }: Attachment) =>
  contentId !== undefined && (related === true || disposition === "inline");

const withEmbeddedImages = (html: string, parts: readonly Attachment[]) => {
  let embedded = html;

  for (const { content, contentId, mimeType } of parts) {
    if (
      contentId !== undefined &&
      Predicate.isString(content) &&
      mimeType.startsWith("image/")
    ) {
      embedded = embedded.replaceAll(
        `cid:${contentId.replaceAll(/^<|>$/gu, "")}`,
        `data:${mimeType};base64,${content}`
      );
    }
  }

  return embedded;
};

/** The message with its body; the images its HTML embeds become `data:` URLs, so it shows them on its own. */
export const parseMessage = async (
  fetched: FetchMessageObject,
  source: Uint8Array
) => {
  const { attachments, html, text, to } = await PostalMime.parse(source, {
    attachmentEncoding: "base64",
  });

  return Message.make({
    ...headerOf(fetched),
    attachments: attachments.flatMap((part) =>
      isEmbedded(part) || part.filename === null ? [] : [part.filename]
    ),
    html: html === undefined ? null : withEmbeddedImages(html, attachments),
    text: text ?? null,
    to: people(to),
  });
};
