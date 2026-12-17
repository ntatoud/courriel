import { Option, Schema } from "effect";

import { Api } from "@courriel/contracts/api";
import { Conversation } from "@courriel/contracts/mail/conversation";
import { ConversationChange } from "@courriel/contracts/mail/conversation-change";
import { EmailAddress } from "@courriel/contracts/mail/email-address";
import { labelOf } from "@courriel/contracts/mail/folder";

import { askInTime, inTurn, isUnsafe } from "#/agents/approval.ts";
import type { AskUser, Deletion } from "#/agents/approval.ts";

const { endpoints } = Api.groups.mail;

const HTTP_FORBIDDEN = 403;

const MAX_SUBJECTS = 5;

const decodeAccount = Schema.decodeUnknownOption(EmailAddress);

const decodeChange = Schema.decodeUnknownOption(
  Schema.fromJsonString(ConversationChange)
);

const decodeLabel = Schema.decodeUnknownOption(
  Schema.fromJsonString(Schema.Struct({ name: Schema.String }))
);

const decodeSubject = Schema.decodeUnknownOption(
  Schema.fromJsonString(Schema.Struct({ subject: Conversation.fields.subject }))
);

const isOfGmail = (folder: string) =>
  labelOf(folder)?.startsWith("\\") === true;

// WARNING: giving a conversation the label `\Trash` or `\Spam` is, for Gmail, moving it there.
const takesLabelOfGmail = ({ action }: typeof ConversationChange.Type) =>
  (action._tag === "File" && action.add.some(isOfGmail)) ||
  (action._tag === "Restore" && action.folders.some(isOfGmail));

const refused = (tag: string) =>
  Response.json({ _tag: tag }, { status: HTTP_FORBIDDEN });

/** Refuses what no agent may do, whatever the User says. */
export const refuseAgent = () => refused("AgentRefused");

interface Write {
  readonly body: string;
  readonly url: URL;
}

const pass = async (write: Write) => await Promise.resolve(write);

/**
 * Lets a write of an agent on to the API, once the User approves it when it deletes: each one, every time. It gives
 * back the write to send, made from what the User was asked about, or the answer that refuses it.
 */
export const agentGuard = ({
  answer,
  ask,
}: {
  readonly answer: (request: Request) => Promise<Response>;
  readonly ask: AskUser;
}) => {
  const oneByOne = inTurn();

  const readSubject = async (url: URL, folder: string, id: string) => {
    const conversation = new URL(
      endpoints.conversation.path.replace(":id", () => encodeURIComponent(id)),
      url
    );

    conversation.search = url.search;
    conversation.searchParams.set("folder", folder);

    const response = await answer(new Request(conversation));

    return response.ok
      ? Option.match(decodeSubject(await response.text()), {
          onNone: refuseAgent,
          onSome: ({ subject }) => subject,
        })
      : response;
  };

  const approve = async (
    write: Write,
    signal: AbortSignal,
    about: (account: string, url: URL) => Promise<Deletion | Response>
  ) => {
    const account = decodeAccount(write.url.searchParams.get("account"));

    if (Option.isNone(account)) {
      return refuseAgent();
    }

    const url = new URL(write.url);
    url.search = new URLSearchParams({ account: account.value }).toString();

    return await oneByOne(signal, async () => {
      const deletion = await about(account.value, url);

      if (deletion instanceof Response) {
        return deletion;
      }

      const said = await askInTime(ask, deletion, signal);

      if (said === "approved") {
        return { ...write, url };
      }

      return refused(
        said === "refused" ? "ApprovalRefused" : "ApprovalUnanswered"
      );
    });
  };

  const changeConversations = async (write: Write, signal: AbortSignal) => {
    const change = decodeChange(write.body);

    if (Option.isNone(change) || takesLabelOfGmail(change.value)) {
      return refuseAgent();
    }

    const { action, folder } = change.value;
    const known = { ...write, body: JSON.stringify(change.value) };
    const { _tag: tag } = action;

    if (!isUnsafe(tag)) {
      return known;
    }

    const ids = [...new Set(change.value.ids)];

    return await approve(known, signal, async (account, url) => {
      const read = await Promise.all(
        ids
          .slice(0, MAX_SUBJECTS)
          .map(async (id) => await readSubject(url, folder, id))
      );

      const subjects = read.flatMap((each) =>
        each instanceof Response ? [] : [each]
      );

      return (
        read.find((each) => each instanceof Response) ?? {
          account,
          action: tag,
          count: ids.length,
          subjects,
        }
      );
    });
  };

  const deleteLabel = async (write: Write, signal: AbortSignal) => {
    const label = decodeLabel(write.body);

    if (Option.isNone(label)) {
      return refuseAgent();
    }

    return await approve(
      { ...write, body: JSON.stringify(label.value) },
      signal,
      async (account) =>
        await Promise.resolve({
          account,
          action: "DeleteLabel",
          label: label.value.name,
        })
    );
  };

  return {
    changeConversations,
    createLabel: pass,
    deleteLabel,
    renameLabel: pass,
  };
};
