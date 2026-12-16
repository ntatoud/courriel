import type { MessageSummary } from "@courriel/contracts/mail/message-summary";
import { m } from "@courriel/i18n/messages";

export const senderName = (from: MessageSummary["from"]) =>
  [from?.name, from?.address].find(
    (each) => each !== undefined && each !== ""
  ) ?? m.mail_unknown_sender();
