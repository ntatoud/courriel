import { useParams } from "@tanstack/react-router";

import { renderRoutes } from "#/lib/test-utils.tsx";
import { ConversationPage } from "#/modules/mail/conversation-page.tsx";
import { MailPage } from "#/modules/mail/mail-page.tsx";

const MAIL = "/api/mail";
export const ACCOUNT = `${MAIL}/account`;
export const CONVERSATIONS = `${MAIL}/conversations`;

export const me = { address: "ada@example.com", name: "Ada Lovelace" };
const grace = { address: "grace@example.com", name: "Grace Hopper" };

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

const inbox = {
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
  [`${MAIL}/folders`, [inbox, bills]],
]);

const List = () => {
  const { folder = "inbox" } = useParams({ strict: false });

  return (
    <MailPage folder={folder} openId={null}>
      {null}
    </MailPage>
  );
};

const Reading = () => {
  const { conversation = "", folder = "inbox" } = useParams({ strict: false });

  return (
    <MailPage folder={folder} openId={conversation}>
      <ConversationPage folder={folder} id={conversation} />
    </MailPage>
  );
};

export const renderMail = async (at = "/mail/inbox") =>
  await renderRoutes(
    { "/mail/$folder": List, "/mail/$folder/$conversation": Reading },
    { at, toasts: true }
  );
