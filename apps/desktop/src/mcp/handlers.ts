import { Effect, Option, Schema } from "effect";

import type {
  AccountFilters,
  FilterChange,
} from "@courriel/contracts/agent-filters";
import type { ConversationChange } from "@courriel/contracts/mail/conversation-change";
import { MailFilter } from "@courriel/contracts/mail/mail-filter";
import type { SignatureSource } from "@courriel/contracts/signature";

import { Courriel } from "#/mcp/courriel.ts";
import {
  describeConversation,
  describeMessage,
  describeSubscription,
  withUntrusted,
} from "#/mcp/describe.ts";
import { describeFile } from "#/mcp/file.ts";
import { refuse } from "#/mcp/refused.ts";
import {
  FOLDERS_PER_PAGE,
  MailTools,
  MESSAGES_PER_PAGE,
  SUBSCRIPTIONS_PER_PAGE,
} from "#/mcp/tools.ts";

const INBOX = "inbox";

const describeSignature = ({
  account,
  answer,
}: {
  readonly account: string;
  readonly answer: typeof SignatureSource.Type;
}) => JSON.stringify({ account, ...answer });

const sourceOf = Effect.fnUntraced(function* sourceOf({
  html,
  markdown,
}: {
  readonly html?: string;
  readonly markdown?: string;
}) {
  if (html !== undefined && markdown === undefined) {
    return { html };
  }

  if (markdown !== undefined && html === undefined) {
    return { markdown };
  }

  return yield* refuse(
    "Nothing changed: give the signature either as `markdown` or as `html`, not both. An empty `markdown` removes it."
  );
});

const decodeFilter = Schema.decodeUnknownOption(MailFilter);

const filterOf = Effect.fnUntraced(function* filterOf(given: {
  readonly from?: string;
  readonly keepsInbox?: boolean;
  readonly label: string;
  readonly subject?: string;
  readonly to?: string;
}) {
  const filter = decodeFilter({
    from: null,
    keepsInbox: false,
    subject: null,
    to: null,
    ...given,
  });

  return Option.isSome(filter)
    ? filter.value
    : yield* refuse(
        "Nothing changed: give a `label`, and at least one of `from`, `to` and `subject`, each with a letter or a digit and up to 200 characters."
      );
});

const describeFilters = ({
  account,
  answer,
}: {
  readonly account: string;
  readonly answer: typeof AccountFilters.Type;
}) =>
  JSON.stringify({
    account,
    filters: answer.filters.map(({ filter, id }) => ({ id, ...filter })),
  });

export const MailToolHandlers = MailTools.toLayer(
  Effect.gen(function* makeHandlers() {
    const { accounts, onAccount } = yield* Courriel;

    const change = (
      asked: string | undefined,
      payload: typeof ConversationChange.Type
    ) =>
      onAccount(asked, ({ mail }, query) =>
        mail.changeConversations({ payload, query })
      ).pipe(
        Effect.map(({ account }) =>
          JSON.stringify({
            account,
            done: payload.ids,
            note: "A conversation no longer in the folder was left out.",
          })
        )
      );

    const changeFilter = (
      asked: string | undefined,
      payload: typeof FilterChange.Type
    ) =>
      onAccount(asked, ({ filters }, query) =>
        filters.change({ payload, query })
      ).pipe(Effect.map(describeFilters));

    return MailTools.of({
      archive_conversations: ({ account, ids }) =>
        change(account, {
          action: { _tag: "File", add: [], remove: [INBOX] },
          folder: INBOX,
          ids,
        }),
      create_filter: ({ account, ...given }) =>
        filterOf(given).pipe(
          Effect.flatMap((filter) =>
            changeFilter(account, { _tag: "Create", filter })
          )
        ),
      create_label: ({ account, name }) =>
        onAccount(account, ({ mail }, query) =>
          mail.createLabel({ payload: { name }, query })
        ).pipe(
          Effect.map((done) =>
            JSON.stringify({ account: done.account, created: name })
          )
        ),
      delete_conversations_forever: ({ account, from, ids }) =>
        change(account, { action: { _tag: "Delete" }, folder: from, ids }),
      delete_filter: ({ account, id }) =>
        changeFilter(account, { _tag: "Delete", id }),
      delete_label: ({ account, name }) =>
        onAccount(account, ({ mail }, query) =>
          mail.deleteLabel({ payload: { name }, query })
        ).pipe(
          Effect.map((done) =>
            JSON.stringify({ account: done.account, deleted: name })
          )
        ),
      label_conversations: ({ account, add, ids, remove }) =>
        change(account, {
          action: { _tag: "File", add, remove },
          folder: INBOX,
          ids,
        }),
      list_accounts: () =>
        accounts.pipe(
          Effect.map((connected) =>
            JSON.stringify({ accounts: connected.map(({ email }) => email) })
          )
        ),
      list_conversations: ({ account, folder = INBOX, ...page }) =>
        onAccount(account, ({ mail }, query) =>
          mail.conversations({ query: { ...query, ...page, folder } })
        ).pipe(
          Effect.map(({ account: named, answer }) =>
            withUntrusted(
              { account: named, folder, next: answer.next },
              answer.conversations.map(describeConversation)
            )
          )
        ),
      list_filters: ({ account }) =>
        onAccount(account, ({ filters }, query) =>
          filters.list({ query })
        ).pipe(Effect.map(describeFilters)),
      list_folders: ({ account, after = 0 }) =>
        onAccount(account, ({ mail }, query) => mail.folders({ query })).pipe(
          Effect.map(({ account: named, answer }) => {
            const end = after + FOLDERS_PER_PAGE;

            return JSON.stringify({
              account: named,
              folders: answer
                .slice(after, end)
                .map(({ id, total, unread }) => ({ id, total, unread })),
              next: end < answer.length ? end : null,
            });
          })
        ),
      list_subscriptions: ({ account, after = 0 }) =>
        onAccount(account, ({ mail }, query) =>
          mail.subscriptions({ query })
        ).pipe(
          Effect.map(({ account: named, answer }) => {
            const { inboxOnly, since, subscriptions } = answer;
            const end = after + SUBSCRIPTIONS_PER_PAGE;

            return withUntrusted(
              {
                account: named,
                inboxOnly,
                next: end < subscriptions.length ? end : null,
                since,
              },
              subscriptions.slice(after, end).map(describeSubscription)
            );
          })
        ),
      mark_conversations: ({ account, folder = INBOX, ids, read }) =>
        change(account, { action: { _tag: "MarkRead", read }, folder, ids }),
      read_attachment: ({ account, folder = INBOX, part, uid }) =>
        onAccount(account, ({ mail }, query) =>
          mail.attachment({
            params: { part, uid },
            query: { ...query, folder },
            responseMode: "decoded-and-response",
          })
        ).pipe(
          Effect.flatMap(({ account: named, answer: [content, { headers }] }) =>
            describeFile(named, {
              content,
              type: headers["content-type"] ?? "",
            })
          )
        ),
      read_conversation: ({ account, before, folder = INBOX, id }) =>
        onAccount(account, ({ mail }, query) =>
          mail.conversation({ params: { id }, query: { ...query, folder } })
        ).pipe(
          Effect.map(({ account: named, answer }) => {
            const end = Math.min(before ?? Infinity, answer.messages.length);

            const start = Math.max(0, end - MESSAGES_PER_PAGE);

            return withUntrusted(
              {
                account: named,
                count: answer.messages.length,
                folders: answer.folders,
                id,
                next: start > 0 ? start : null,
              },
              answer.messages.slice(start, end).map(describeMessage)
            );
          })
        ),
      read_signature: ({ account }) =>
        onAccount(account, ({ signature }, query) =>
          signature.read({ query })
        ).pipe(Effect.map(describeSignature)),
      rename_label: ({ account, name, to }) =>
        onAccount(account, ({ mail }, query) =>
          mail.renameLabel({ payload: { name, to }, query })
        ).pipe(
          Effect.map((done) =>
            JSON.stringify({ account: done.account, from: name, to })
          )
        ),
      report_spam: ({ account, folder = INBOX, ids }) =>
        change(account, { action: { _tag: "Spam" }, folder, ids }),
      restore_conversations: ({ account, folders, from, ids }) =>
        change(account, {
          action: { _tag: "Restore", folders },
          folder: from,
          ids,
        }),
      set_signature: ({ account, ...source }) =>
        sourceOf(source).pipe(
          Effect.flatMap((payload) =>
            onAccount(account, ({ signature }, query) =>
              signature.set({ payload, query })
            )
          ),
          Effect.map(describeSignature)
        ),
      star_conversations: ({ account, folder = INBOX, ids, starred }) =>
        change(account, { action: { _tag: "Star", starred }, folder, ids }),
      trash_conversations: ({ account, folder = INBOX, ids }) =>
        change(account, { action: { _tag: "Trash" }, folder, ids }),
      unsubscribe: ({ account, ...payload }) =>
        onAccount(account, ({ mail }, query) =>
          mail.endSubscription({ payload, query })
        ).pipe(
          Effect.map(({ account: named, answer: { moved } }) =>
            JSON.stringify({
              account: named,
              moved,
              unsubscribed: payload.action !== "Trash",
            })
          )
        ),
      update_filter: ({ account, id, ...given }) =>
        filterOf(given).pipe(
          Effect.flatMap((filter) =>
            changeFilter(account, { _tag: "Update", filter, id })
          )
        ),
    });
  })
);
