import type { Message } from "@courriel/contracts/mail/message";
import { m } from "@courriel/i18n/messages";

const POLICY =
  "default-src 'none'; img-src data: https:; style-src 'unsafe-inline'; font-src data: https:";

const documentOf = (html: string) =>
  `<!doctype html><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="${POLICY}"><meta name="referrer" content="no-referrer"><base target="_blank"><style>:root{color-scheme:light;font-family:system-ui,sans-serif}body{margin:1rem;overflow-wrap:anywhere}img{max-width:100%}</style>${html}`;

/** The sender's HTML runs no script and reads nothing of the app: a sandbox with an origin of its own, and a policy. */
export const MessageBody = ({ html, text }: Pick<Message, "html" | "text">) => {
  if (html !== null) {
    return (
      <iframe
        className="min-h-96 w-full flex-1 rounded-2xl border bg-white"
        referrerPolicy="no-referrer"
        sandbox="allow-popups allow-popups-to-escape-sandbox"
        srcDoc={documentOf(html)}
        title={m.mail_message_body()}
      />
    );
  }

  return (
    <p className="text-sm break-words whitespace-pre-wrap">
      {text ?? m.mail_message_empty()}
    </p>
  );
};
