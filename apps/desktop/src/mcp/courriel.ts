import { Context, Effect, Layer, Schema } from "effect";
import { FetchHttpClient } from "effect/http";
import { HttpApiClient } from "effect/http-api";

import { AgentApi } from "@courriel/contracts/agent-api";

import { refuse } from "#/mcp/refused.ts";
import { socketFetch } from "#/mcp/socket-fetch.ts";

// WARNING: never resolved nor reached: a request goes over the socket, whatever its host.
const BASE_URL = "https://courriel.localhost";

const CLOSED =
  "Courriel does not answer. Ask the User to open the Courriel desktop app and to turn on Agents in its Settings, then try again.";

const FAILED = "Courriel could not do it. Try again later.";

const REASONS: ReadonlyMap<string, string> = new Map([
  [
    "AgentRefused",
    "Courriel lets no agent do this. A label whose name starts with `\\` belongs to Gmail: use only the labels list_folders gives.",
  ],
  [
    "ApprovalRefused",
    "The User refused it in Courriel, and nothing changed. Do not try again unless the User asks for it.",
  ],
  [
    "ApprovalUnanswered",
    "Courriel asked the User to approve it, and got no answer: nothing changed. Ask the User to be at Courriel before you try again.",
  ],
  [
    "AccountUnknown",
    "This account is not connected in Courriel. Call list_accounts for those that are.",
  ],
  [
    "AttachmentNotFound",
    "This file does not exist. Read the conversation again for the files of its messages.",
  ],
  [
    "ConversationNotFound",
    "This conversation is not there. It may be gone, or in another folder: spam and trash are apart from the rest.",
  ],
  [
    "FolderNotFound",
    "This folder does not exist. Call list_folders for the ids of the folders. If you called unsubscribe, Gmail hides the trash from Courriel, and nothing changed: the action `Unsubscribe` still works, and leaves the mail where it is.",
  ],
  [
    "FilterChanged",
    "Nothing changed: the filter became another while the User was asked. Call list_filters, then try again.",
  ],
  [
    "FilterUnknown",
    "Nothing changed: no filter of this account has this id. Call list_filters for those it has.",
  ],
  [
    "ImageNew",
    "Nothing changed: an agent adds no image to a signature, neither a file nor an address. Use only the images read_signature gives, and ask the User to add others in Settings.",
  ],
  [
    "ImageUnknown",
    "Nothing changed: no image of the signature has this name. Call read_signature for the names of its images.",
  ],
  [
    "LabelRefused",
    "Gmail refused this label: the name is taken or kept by Gmail, or no label of the User has it.",
  ],
  [
    "LabelUnknown",
    "Nothing changed: the account has no label of this name. Call list_folders for those it has, or create_label first.",
  ],
  [
    "MailCredentialsRefused",
    "Google no longer accepts the app password of this account. Ask the User to reconnect it in Courriel.",
  ],
  [
    "MailNotMoved",
    "The mail did not all move to the trash. If you asked to unsubscribe, that is done: do not ask for it again. Call unsubscribe with the action `Trash` for the mail left.",
  ],
  ["MailNotConnected", "This account is not connected in Courriel."],
  ["MailUnreachable", "Courriel cannot reach Gmail. Try again in a moment."],
  [
    "NoRoom",
    "Nothing changed: this device has no room left to keep it. Tell the User.",
  ],
  [
    "PageNotReady",
    "The window of Courriel is closed or still loading, and did not answer. Ask the User to open it, then read again what you want to change before you try again.",
  ],
  [
    "SignatureChanged",
    "Nothing changed: the signature became another while the User was asked. Call read_signature, then try again.",
  ],
  [
    "SubscriptionNotFound",
    "This subscription is not there. Call list_subscriptions for those of the account, and give its `address` and `list` as they are.",
  ],
  [
    "TooLarge",
    "Nothing changed: a signature holds up to 500 KB, images included. Make it shorter, or remove an image.",
  ],
  [
    "TooLong",
    "Nothing changed: the User has to see the whole signature to approve it, about 30 lines of 80 characters. Make it shorter.",
  ],
  ["TransportError", CLOSED],
  [
    "UnsubscribeFailed",
    "The sender did not take the request, or its mail names no way to send one that works: nothing moved. Tell the User. The action `Trash` still moves its mail to the trash.",
  ],
  [
    "UnsubscribeNeedsUser",
    "This sender only lets the User go on a web page, and nothing changed. Send the User to Subscriptions in Courriel, to unsubscribe there.",
  ],
]);

interface Failure {
  readonly _tag: string;
  readonly reason?: unknown;
}

const isTagged = Schema.is(Schema.Struct({ _tag: Schema.String }));

const isName = Schema.is(Schema.String);

const nameOf = ({ _tag, reason }: Failure) => {
  if (isName(reason)) {
    return reason;
  }

  return isTagged(reason) ? reason._tag : _tag;
};

const explain = (failure: Failure) =>
  refuse(REASONS.get(nameOf(failure)) ?? FAILED);

/** The API of the running app, as far as its gate lets an agent go. `onAccount` acts on the account asked for, or on the only one: with several, an agent has to name it. */
export class Courriel extends Context.Service<Courriel>()(
  "@courriel/desktop/Courriel",
  {
    make: Effect.gen(function* make() {
      const client = yield* HttpApiClient.make(AgentApi, { baseUrl: BASE_URL });
      const accounts = client.mail.accounts().pipe(Effect.catch(explain));

      const onAccount = Effect.fnUntraced(function* onAccount<
        Answer,
        Error extends Failure,
      >(
        asked: string | undefined,
        use: (
          courriel: typeof client,
          query: { readonly account: string }
        ) => Effect.Effect<Answer, Error>
      ) {
        const emails = (yield* accounts).map(({ email }) => email);

        const account =
          asked === undefined && emails.length === 1
            ? emails[0]
            : emails.find((email) => email === asked?.trim().toLowerCase());

        if (account === undefined) {
          return yield* refuse(
            emails.length === 0
              ? "No Gmail account is connected. Ask the User to connect one in Courriel."
              : `Name the account to act on, one of: ${emails.join(", ")}.`
          );
        }

        const answer = yield* use(client, { account }).pipe(
          Effect.catch(explain)
        );

        return { account, answer };
      });

      return { accounts, onAccount };
    }),
  }
) {
  static readonly layer = (directory: string) =>
    Layer.effect(Courriel, Courriel.make).pipe(
      Layer.provide(FetchHttpClient.layer),
      Layer.provide(
        Layer.succeed(FetchHttpClient.Fetch, socketFetch(directory))
      )
    );
}
