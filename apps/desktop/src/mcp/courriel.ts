import { Context, Effect, Layer, Schema } from "effect";
import { FetchHttpClient } from "effect/http";
import { HttpApiClient } from "effect/http-api";

import { Api } from "@courriel/contracts/api";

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
    "AttachmentNotFound",
    "This file does not exist. Read the conversation again for the files of its messages.",
  ],
  [
    "ConversationNotFound",
    "This conversation is not there. It may be gone, or in another folder: spam and trash are apart from the rest.",
  ],
  [
    "FolderNotFound",
    "This folder does not exist. Call list_folders for the ids of the folders.",
  ],
  [
    "LabelRefused",
    "Gmail refused this label: the name is taken or kept by Gmail, or no label of the User has it.",
  ],
  [
    "MailCredentialsRefused",
    "Google no longer accepts the app password of this account. Ask the User to reconnect it in Courriel.",
  ],
  ["MailNotConnected", "This account is not connected in Courriel."],
  ["MailUnreachable", "Courriel cannot reach Gmail. Try again in a moment."],
  ["TransportError", CLOSED],
]);

interface Failure {
  readonly _tag: string;
  readonly reason?: unknown;
}

const isTagged = Schema.is(Schema.Struct({ _tag: Schema.String }));

const explain = ({ _tag, reason }: Failure) =>
  refuse(REASONS.get(isTagged(reason) ? reason._tag : _tag) ?? FAILED);

/** The API of the running app, as far as its gate lets an agent go. `onAccount` acts on the account asked for, or on the only one: with several, an agent has to name it. */
export class Courriel extends Context.Service<Courriel>()(
  "@courriel/desktop/Courriel",
  {
    make: Effect.gen(function* make() {
      const { mail } = yield* HttpApiClient.make(Api, { baseUrl: BASE_URL });

      const onAccount = Effect.fnUntraced(function* onAccount<
        Answer,
        Error extends Failure,
      >(
        asked: string | undefined,
        use: (
          client: typeof mail,
          query: { readonly account: string }
        ) => Effect.Effect<Answer, Error>
      ) {
        const accounts = yield* mail.accounts().pipe(Effect.catch(explain));
        const emails = accounts.map(({ email }) => email);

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

        const answer = yield* use(mail, { account }).pipe(
          Effect.catch(explain)
        );

        return { account, answer };
      });

      return {
        accounts: mail.accounts().pipe(Effect.catch(explain)),
        onAccount,
      };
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
