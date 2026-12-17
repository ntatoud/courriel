import type { QueryClient } from "@tanstack/react-query";
import { useParams, useSearch } from "@tanstack/react-router";
import { Schema } from "effect";
import { page } from "vite-plus/test/browser";

import { ConversationChange } from "@courriel/contracts/mail/conversation-change";

import { renderRoutes, stubApi } from "#/lib/test-utils.tsx";
import { ConnectPage } from "#/modules/accounts/connect-page.tsx";
import { LastMailbox } from "#/modules/accounts/last-mailbox.tsx";
import { ConversationPage } from "#/modules/mail/conversation-page.tsx";
import { MailPage } from "#/modules/mail/mail-page.tsx";
import type { SettingsPlace } from "#/modules/settings/settings-place.ts";
import { SubscriptionsPage } from "#/modules/subscriptions/subscriptions-page.tsx";

const MAIL = "/api/mail";
export const ACCOUNTS = `${MAIL}/accounts`;
export const CONVERSATIONS = `${MAIL}/conversations`;

export const me = { address: "ada@example.com", name: "Ada Lovelace" };

export const MAILBOX = `/mail/u/${me.address}`;

export const grace = { address: "grace@example.com", name: "Grace Hopper" };

export const summary = (id: string, subject: string) => ({
  count: 1,
  date: "2026-11-30T15:04:00.000Z",
  folders: ["inbox"],
  hasAttachments: false,
  hasDraft: false,
  id,
  primary: true,
  senders: [grace],
  snippet: "Merci",
  starred: false,
  subject,
  to: [me],
  unread: true,
  unreadIn: ["inbox"],
});

export const message = {
  attachments: [
    {
      name: "invoice.pdf",
      part: "2",
      size: 2_400_000,
      type: "application/pdf",
    },
  ],
  authenticated: true,
  bcc: [],
  cc: [],
  date: "2026-11-30T15:04:00.000Z",
  draft: false,
  from: grace,
  html: "<p>Merci</p><script>parent.document.title = 'owned'</script><blockquote type=cite>Before</blockquote>",
  messageId: "<invoice@example.com>",
  received: true,
  references: [],
  replyTo: [],
  starred: false,
  subject: "Invoice",
  text: null,
  to: [me],
  uid: 900,
  unread: true,
  unsubscribe: null,
};

const inboxFolder = {
  id: "inbox",
  name: "INBOX",
  role: "inbox",
  total: 2,
  unread: 1,
};

export const bills = {
  id: "label:Work/Bills",
  name: "Work/Bills",
  role: null,
  total: 1,
  unread: 0,
};

export const answers = new Map<string, unknown>([
  [ACCOUNTS, [{ email: me.address }]],
  [CONVERSATIONS, { conversations: [summary("900", "Invoice")], next: null }],
  [
    `${CONVERSATIONS}/900`,
    {
      folders: ["inbox"],
      id: "900",
      messages: [message],
      subject: "Invoice",
    },
  ],
  [`${MAIL}/contacts`, [grace, { address: "linus@example.com", name: "" }]],
  [`${MAIL}/folders`, [inboxFolder, bills]],
]);

const List = () => {
  const { account = "", folder = "inbox" } = useParams({ strict: false });

  return (
    <MailPage
      account={account}
      folder={folder}
      openId={null}
      search={useSearch({ strict: false })}
    >
      {null}
    </MailPage>
  );
};

const Reading = () => {
  const {
    account = "",
    conversation = "",
    folder = "inbox",
  } = useParams({ strict: false });

  return (
    <MailPage
      account={account}
      folder={folder}
      openId={conversation}
      search={useSearch({ strict: false })}
    >
      <ConversationPage folder={folder} id={conversation} />
    </MailPage>
  );
};

const Subscriptions = () => {
  const { account = "" } = useParams({ strict: false });

  return <SubscriptionsPage account={account} />;
};

const Old = () => {
  const { folder = "inbox" } = useParams({ strict: false });

  return <LastMailbox folder={folder} search={useSearch({ strict: false })} />;
};

const Connect = () => <ConnectPage account={null} />;

export const renderMail = async (
  at = `${MAILBOX}/inbox`,
  options: {
    readonly client?: QueryClient;
    readonly isStrict?: boolean;
  } = {}
) =>
  await renderRoutes(
    {
      "/connect": Connect,
      "/mail/$folder": Old,
      "/mail/u/$account/$folder": List,
      "/mail/u/$account/$folder/$conversation": Reading,
      "/mail/u/$account/subscriptions": Subscriptions,
    },
    { ...options, at, toasts: true }
  );

export const renderSettings = async (
  place: SettingsPlace,
  options: { readonly toasts?: boolean } = {}
) =>
  await renderRoutes(
    { "/": () => null },
    { ...options, at: `/?settings=${place}` }
  );

const WIDTH = 1280;
const HEIGHT = 800;
const CHANGES = `${CONVERSATIONS}/changes`;
const DRAFTS = `${MAIL}/drafts`;
const DONE = 204;
const SAVED = { body: { messageId: "<draft@example.com>" }, status: 200 };

const SUBJECTS = new Map([
  ["1", "Invoice"],
  ["2", "Lunch"],
  ["3", "Photos"],
]);

type Change = typeof ConversationChange.Type;

export const readChange = Schema.decodeUnknownSync(ConversationChange);

const inboxOf = () => {
  const gone = new Set<string>();
  const read = new Set<string>();

  return {
    change: ({ action, ids }: Change) => {
      const isBack =
        action._tag === "Restore" ||
        (action._tag === "File" && action.add.includes("inbox"));

      for (const id of ids) {
        if (action._tag === "MarkRead") {
          read.add(id);
        } else if (isBack) {
          gone.delete(id);
        } else {
          gone.add(id);
        }
      }
    },
    conversations: () =>
      [...SUBJECTS].flatMap(([id, subject]) =>
        gone.has(id) ? [] : [{ ...summary(id, subject), unread: !read.has(id) }]
      ),
  };
};

/** Gmail with an inbox of three, which keeps what it is asked to change, unless `change` answers otherwise. `more` answers paths its own way. */
export const stubMail = async (
  change: () =>
    | Promise<{ readonly body?: object; readonly status: number }>
    | { readonly body?: object; readonly status: number } = () => ({
    status: DONE,
  }),
  more: ReadonlyMap<string, unknown> = new Map()
) => {
  await page.viewport(WIDTH, HEIGHT);
  const inbox = inboxOf();

  return stubApi(async ({ body, method, path }) => {
    if (path === CHANGES) {
      const answer = await change();

      if (answer.status === DONE) {
        inbox.change(readChange(body));
      }

      return answer;
    }

    if (path === DRAFTS) {
      return SAVED;
    }

    if (method !== "GET") {
      return await change();
    }

    if (path === CONVERSATIONS) {
      return {
        body: { conversations: inbox.conversations(), next: null },
        status: 200,
      };
    }

    const id = path.split("/").at(-1) ?? "";

    return {
      body: more.get(path) ??
        answers.get(path) ?? {
          folders: ["inbox"],
          id,
          messages: [{ ...message, uid: Number(id) }],
          subject: `Subject ${id}`,
        },
      status: 200,
    };
  });
};

const REFUSED = { body: { _tag: "MailCredentialsRefused" }, status: 403 };

export const engines = "ada@engines.example";

/**
 * Two accounts, `me` then `engines`, each with one unread conversation of its own. `held` keeps back the answers about
 * an account; `refused` is one whose app password Google no longer takes.
 */
export const stubAccounts = async ({
  held = new Map(),
  refused = null,
  send = () => ({ status: DONE }),
}: {
  readonly held?: ReadonlyMap<string, Promise<void>>;
  readonly refused?: string | null;
  readonly send?: () => { readonly status: number };
} = {}) => {
  await page.viewport(WIDTH, HEIGHT);

  const connected = new Map([
    [me.address, summary("1", "Invoice")],
    [engines, summary("2", "Payroll")],
  ]);

  const readOf = (path: string, account: string) => {
    const mail = connected.get(account);
    const after = held.get(account);

    if (mail === undefined || account === refused) {
      return REFUSED;
    }

    const body =
      path === CONVERSATIONS
        ? { conversations: [mail], next: null }
        : answers.get(path);

    return after === undefined
      ? { body, status: 200 }
      : { after, body, status: 200 };
  };

  return stubApi(({ method, path, query }) => {
    const account = query?.account ?? "";

    if (method === "DELETE") {
      connected.delete(account);

      return { status: DONE };
    }

    if (path === DRAFTS) {
      return SAVED;
    }

    if (method !== "GET") {
      return send();
    }

    return path === ACCOUNTS
      ? {
          body: [...connected.keys()].map((email) => ({ email })),
          status: 200,
        }
      : readOf(path, account);
  });
};
