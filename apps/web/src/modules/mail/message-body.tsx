import type { ConversationMessage } from "@courriel/contracts/mail/conversation-message";
import { m } from "@courriel/i18n/messages";

import { documentOf } from "#/modules/mail/message-document.ts";
import { PlainText } from "#/modules/mail/plain-text.tsx";

const fitHeight = (frame: HTMLIFrameElement) => {
  const observer = new ResizeObserver(([entry]) => {
    if (entry !== undefined) {
      frame.style.height = `${Math.ceil(entry.target.scrollHeight)}px`;
    }
  });

  const watch = () => {
    const root = frame.contentDocument?.documentElement;

    if (root) {
      observer.disconnect();
      observer.observe(root);
    }
  };

  watch();
  frame.addEventListener("load", watch);

  return () => {
    observer.disconnect();
    frame.removeEventListener("load", watch);
  };
};

/**
 * The sender's HTML in a frame that runs no script. WARNING: never add `allow-scripts`: with `allow-same-origin`, which
 * lets the app measure the frame, a script in a message would read the User's mail.
 */
export const MessageBody = ({
  html,
  text,
}: Pick<ConversationMessage, "html" | "text">) => {
  if (html !== null) {
    return (
      <iframe
        className="h-24 w-full rounded-md bg-white"
        ref={fitHeight}
        referrerPolicy="no-referrer"
        sandbox="allow-same-origin allow-popups allow-popups-to-escape-sandbox"
        srcDoc={documentOf(html, m.mail_quote())}
        title={m.mail_message_body()}
      />
    );
  }

  return text === null || text.trim() === "" ? (
    <p className="text-muted-foreground text-sm">{m.mail_message_empty()}</p>
  ) : (
    <PlainText text={text} />
  );
};
