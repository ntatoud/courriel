import { useState } from "react";

import type { ConversationMessage } from "@courriel/contracts/mail/conversation-message";
import { m } from "@courriel/i18n/messages";
import { Button } from "@courriel/ui/button";
import { usePreference } from "@courriel/ui/preferences";

import type { MessageLook } from "#/modules/mail/message-colors.ts";
import { documentOf, loadsRemote } from "#/modules/mail/message-document.ts";
import { PlainText } from "#/modules/mail/plain-text.tsx";
import { usePreferences } from "#/modules/preferences/preferences-provider.tsx";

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
  surface,
  text,
}: Pick<ConversationMessage, "html" | "text"> &
  Pick<MessageLook, "surface">) => {
  const preferences = usePreferences();
  const { value } = usePreference(preferences.remoteImages);
  const accent = usePreference(preferences.accent).value;
  const scheme = usePreference(preferences.colorScheme).value;
  const [isAsked, setIsAsked] = useState(false);
  const isRemote = isAsked || value === "on";

  if (html !== null) {
    return (
      <>
        {isRemote || !loadsRemote(html) ? null : (
          <p className="text-muted-foreground flex items-center gap-3 text-sm">
            {m.mail_images_hidden()}
            <Button
              onClick={() => {
                setIsAsked(true);
              }}
              size="xs"
              variant="secondary"
            >
              {m.mail_images_show()}
            </Button>
          </p>
        )}
        <iframe
          className="h-24 w-full rounded-md"
          key={`${String(isRemote)} ${scheme} ${accent}`}
          ref={fitHeight}
          referrerPolicy="no-referrer"
          sandbox="allow-same-origin allow-popups allow-popups-to-escape-sandbox"
          srcDoc={documentOf(html, m.mail_quote(), isRemote, {
            accent,
            scheme,
            surface,
          })}
          title={m.mail_message_body()}
        />
      </>
    );
  }

  return text === null || text.trim() === "" ? (
    <p className="text-muted-foreground text-sm">{m.mail_message_empty()}</p>
  ) : (
    <PlainText text={text} />
  );
};
