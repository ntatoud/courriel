import { Array as Arr, Effect } from "effect";
import type { FetchMessageObject } from "imapflow";

import { Conversation } from "@courriel/contracts/mail/conversation";
import { ConversationMessage } from "@courriel/contracts/mail/conversation-message";
import { ConversationNotFound } from "@courriel/contracts/mail/errors";

import { isAuthenticated } from "#/modules/mail/lib/authentication.ts";
import { withMailbox } from "#/modules/mail/lib/connection.ts";
import type { Connection } from "#/modules/mail/lib/connection.ts";
import { uidsOf } from "#/modules/mail/lib/conversation-list.ts";
import {
  dateOf,
  hasFlag,
  isDraft,
  peopleOf,
  senderOf,
} from "#/modules/mail/lib/envelope.ts";
import { foldersOf, wholePathOf } from "#/modules/mail/lib/folders.ts";
import {
  decodePart,
  fetchParts,
  isText,
  partsOf,
  textOf,
} from "#/modules/mail/lib/parts.ts";
import type { Part } from "#/modules/mail/lib/parts.ts";

type Contents = Awaited<ReturnType<typeof fetchParts>>;

// WARNING: a header may come twice, and whoever receives a message adds theirs on top: only the first is sure to be Gmail's.
const headerOf = ({ headers }: FetchMessageObject, wanted: string) =>
  (headers ?? Buffer.alloc(0))
    .toString("utf-8")
    .replaceAll(/\r?\n[\t ]+/gu, " ")
    .split(/\r?\n/u)
    .flatMap((line) => {
      const [name = "", ...value] = line.split(":");

      return name.toLowerCase() === wanted ? [value.join(":").trim()] : [];
    })[0] ?? "";

const referencesOf = (message: FetchMessageObject) => {
  const references = headerOf(message, "references");
  const followed = message.envelope?.inReplyTo ?? "";

  return (
    (references === "" ? followed : references).match(/<[^<>\s]+>/gu) ?? []
  );
};

const unsubscribeOf = (message: FetchMessageObject) => {
  const ways = headerOf(message, "list-unsubscribe").matchAll(
    /<(?<way>(?:https|mailto):[^<>\s]+)>/giu
  );

  const found = [...ways].flatMap(({ groups }) => groups?.way ?? []);

  return found.find((way) => /^https:/iu.test(way)) ?? found[0] ?? null;
};

const joined = (
  message: FetchMessageObject,
  contents: Contents,
  type: string
) => {
  const texts = partsOf(message.bodyStructure).flatMap((part) => {
    const content = contents.get(message.uid)?.get(part.part);

    return content === undefined || !isText(part) || part.type !== type
      ? []
      : [textOf(part, content)];
  });

  return texts.length === 0 ? null : texts.join("\n");
};

const embeddedIn = (
  { bodyStructure }: FetchMessageObject,
  html: string | null
) =>
  partsOf(bodyStructure).filter(
    ({ id, type }) =>
      id !== null &&
      type.startsWith("image/") &&
      html !== null &&
      html.includes(`cid:${id}`)
  );

const withImages = (
  html: string | null,
  embedded: readonly Part[],
  contents: ReadonlyMap<string, Buffer> | undefined
) => {
  let shown = html;

  for (const part of embedded) {
    const content = contents?.get(part.part);

    if (shown !== null && content !== undefined) {
      const data = decodePart(part, content).toString("base64");

      shown = shown.replaceAll(
        `cid:${part.id}`,
        `data:${part.type};base64,${data}`
      );
    }
  }

  return shown;
};

const attachmentsOf = (parts: readonly Part[], embedded: readonly Part[]) => {
  const shown = new Set(embedded.map(({ part }) => part));

  return parts.flatMap((part) =>
    isText(part) || shown.has(part.part)
      ? []
      : [
          {
            name: part.name ?? part.type,
            part: part.part,
            size: part.size,
            type: part.type,
          },
        ]
  );
};

const contentOf = (
  message: FetchMessageObject,
  texts: Contents,
  images: Contents
) => {
  const html = joined(message, texts, "text/html");
  const embedded = embeddedIn(message, html);

  return {
    attachments: attachmentsOf(partsOf(message.bodyStructure), embedded),
    html: withImages(html, embedded, images.get(message.uid)),
    text: joined(message, texts, "text/plain"),
  };
};

const messageOf = (
  message: FetchMessageObject,
  content: ReturnType<typeof contentOf>
) => {
  const { envelope = {}, uid } = message;
  const from = senderOf(message);

  return ConversationMessage.make({
    ...content,
    authenticated: isAuthenticated(
      headerOf(message, "authentication-results"),
      from?.address ?? ""
    ),
    bcc: peopleOf(envelope.bcc),
    cc: peopleOf(envelope.cc),
    date: dateOf(message),
    draft: isDraft(message),
    from,
    messageId: envelope.messageId ?? null,
    references: referencesOf(message),
    replyTo: peopleOf(envelope.replyTo),
    starred: hasFlag(message, "Flagged"),
    subject: envelope.subject ?? "",
    to: peopleOf(envelope.to),
    uid,
    unread: !hasFlag(message, "Seen"),
    unsubscribe: unsubscribeOf(message),
  });
};

const read = async ({ client }: Connection, id: string) => {
  await client.noop();

  const uids = await uidsOf(client, [id]);

  if (uids.length === 0) {
    return [];
  }

  const messages = await client.fetchAll(
    uids.join(","),
    {
      bodyStructure: true,
      envelope: true,
      flags: true,
      headers: ["authentication-results", "references", "list-unsubscribe"],
      internalDate: true,
      labels: true,
    },
    { uid: true }
  );

  const texts = await fetchParts(
    client,
    messages.map(({ bodyStructure, uid }) => ({
      parts: partsOf(bodyStructure).filter(isText),
      uid,
    }))
  );

  const images = await fetchParts(
    client,
    messages.map((message) => ({
      parts: embeddedIn(message, joined(message, texts, "text/html")),
      uid: message.uid,
    }))
  );

  return messages.map((message) => ({
    labels: message.labels ?? new Set<string>(),
    message: messageOf(message, contentOf(message, texts, images)),
  }));
};

export const readConversation = Effect.fn("readConversation")(
  function* readConversation(
    connection: Connection,
    { folder, id }: { readonly folder: string; readonly id: string }
  ) {
    const found = yield* withMailbox(
      connection.client,
      yield* wholePathOf(connection, folder),
      async () => await read(connection, id)
    );

    if (!Arr.isArrayNonEmpty(found)) {
      return yield* Effect.fail(ConversationNotFound.make({}));
    }

    return Conversation.make({
      folders: foldersOf(found.flatMap(({ labels }) => [...labels])),
      id,
      messages: found.map(({ message }) => message),
      subject: found[0].message.subject,
    });
  }
);
