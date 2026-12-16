import { Layer } from "effect";

import { MailHandlers } from "#/modules/mail/lib/handlers.ts";
import { Gmail } from "#/modules/mail/lib/service.ts";

export const MailModule = MailHandlers.pipe(Layer.provide(Gmail.layer));
