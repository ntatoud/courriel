import { useParams, useSearch } from "@tanstack/react-router";
import { Schema } from "effect";
import { page } from "vite-plus/test/browser";

import { ConversationChange } from "@courriel/contracts/mail/conversation-change";

import { renderRoutes, stubApi } from "#/lib/test-utils.tsx";
import { ConversationPage } from "#/modules/mail/conversation-page.tsx";
import { MailPage } from "#/modules/mail/mail-page.tsx";

const MAIL = "/api/mail";
export const ACCOUNT = `${MAIL}/account`;
export const CONVERSATIONS = `${MAIL}/conversations`;

export const me = { address: "ada@example.com", name: "Ada Lovelace" };
export const grace = { address: "grace@example.com", name: "Grace Hopper" };

export const summary = (id: string, subject: string) => ({
  count: 1,
  date: "2026-11-30T15:04:00.000Z",
  folders: ["inbox"],
  hasAttachments: false,
  hasDraft: false,
  id,
  senders: [grace],
  snippet: "Merci",
  starred: false,
  subject,
  to: [me],
  unread: true,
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
  bcc: [],
  cc: [],
  date: "2026-11-30T15:04:00.000Z",
  draft: false,
  from: grace,
  html: "<p>Merci</p><script>parent.document.title = 'owned'</script><blockquote type=cite>Before</blockquote>",
  messageId: "<invoice@example.com>",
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
  [ACCOUNT, { email: me.address }],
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
  const { folder = "inbox" } = useParams({ strict: false });

  return (
    <MailPage
      folder={folder}
      openId={null}
      search={useSearch({ strict: false })}
    >
      {null}
    </MailPage>
  );
};

const Reading = () => {
  const { conversation = "", folder = "inbox" } = useParams({ strict: false });

  return (
    <MailPage
      folder={folder}
      openId={conversation}
      search={useSearch({ strict: false })}
    >
      <ConversationPage folder={folder} id={conversation} />
    </MailPage>
  );
};

export const renderMail = async (at = "/mail/inbox") =>
  await renderRoutes(
    { "/mail/$folder": List, "/mail/$folder/$conversation": Reading },
    { at, toasts: true }
  );

const WIDTH = 1280;
const HEIGHT = 800;
const CHANGES = `${CONVERSATIONS}/changes`;
const DRAFTS = `${MAIL}/drafts`;
const DONE = 204;

const SUBJECTS = new Map([
  ["1", "Invoice"],
  ["2", "Lunch"],
  ["3", "Photos"],
]);

type Change = typeof ConversationChange.Type;

const readChange = Schema.decodeUnknownSync(ConversationChange);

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
      return { body: { messageId: "<draft@example.com>" }, status: 200 };
    }

    if (method === "POST") {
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
