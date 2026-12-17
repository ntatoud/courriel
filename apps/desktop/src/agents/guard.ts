import { Option, Schema } from "effect";

import { Api } from "@courriel/contracts/api";
import { Conversation } from "@courriel/contracts/mail/conversation";
import { ConversationChange } from "@courriel/contracts/mail/conversation-change";
import { EmailAddress } from "@courriel/contracts/mail/email-address";
import { labelOf } from "@courriel/contracts/mail/folder";
import { SubscriptionEnd } from "@courriel/contracts/mail/subscription-end";
import { SubscriptionList } from "@courriel/contracts/mail/subscription-list";

import { isUnsafe, refusedWith } from "#/agents/approval.ts";
import type { Act, approvals } from "#/agents/approval.ts";

const { endpoints } = Api.groups.mail;

const HTTP_NOT_FOUND = 404;
const HTTP_BAD_GATEWAY = 502;

const MAX_SUBJECTS = 5;

const decodeAccount = Schema.decodeUnknownOption(EmailAddress);

const decodeChange = Schema.decodeUnknownOption(
  Schema.fromJsonString(ConversationChange)
);

const decodeLabel = Schema.decodeUnknownOption(
  Schema.fromJsonString(Schema.Struct({ name: Schema.String }))
);

const decodeEnd = Schema.decodeUnknownOption(
  Schema.fromJsonString(SubscriptionEnd)
);

const decodeSubscriptions = Schema.decodeUnknownOption(
  Schema.fromJsonString(SubscriptionList)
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

/** Refuses what no agent may do, whatever the User says. */
export const refuseAgent = () => refusedWith({ _tag: "AgentRefused" });

interface Write {
  readonly body: string;
  readonly url: URL;
}

const pass = async (write: Write) => await Promise.resolve(write);

const whyNotEnd = (
  { since, subscriptions }: SubscriptionList,
  { action, address, list }: typeof SubscriptionEnd.Type
) => {
  const found = subscriptions.find(
    (each) => each.address === address && each.list === list
  );

  if (since !== null) {
    return refusedWith({ _tag: "MailUnreachable" }, HTTP_BAD_GATEWAY);
  }

  if (found === undefined) {
    return refusedWith({ _tag: "SubscriptionNotFound" }, HTTP_NOT_FOUND);
  }

  if (found.way?._tag === "Page") {
    return refusedWith({ _tag: "UnsubscribeNeedsUser" });
  }

  return found.way === null && action !== "Trash"
    ? refusedWith({ _tag: "UnsubscribeFailed" }, HTTP_BAD_GATEWAY)
    : found;
};

/**
 * Lets a write of an agent on to the API, once the User approves it when it deletes or unsubscribes: each one, every time. It gives
 * back the write to send, made from what the User was asked about, or the answer that refuses it.
 */
export const agentGuard = ({
  answer,
  inApproval,
}: {
  readonly answer: (request: Request) => Promise<Response>;
  readonly inApproval: ReturnType<typeof approvals>;
}) => {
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
    about: (account: string, url: URL) => Promise<Act | Response>
  ) => {
    const account = decodeAccount(write.url.searchParams.get("account"));

    if (Option.isNone(account)) {
      return refuseAgent();
    }

    const url = new URL(write.url);
    url.search = new URLSearchParams({ account: account.value }).toString();

    return await inApproval(signal, async (ask) => {
      const act = await about(account.value, url);

      return act instanceof Response
        ? act
        : ((await ask(act)) ?? { ...write, url });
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

  const endSubscription = async (write: Write, signal: AbortSignal) => {
    const end = decodeEnd(write.body);

    if (Option.isNone(end)) {
      return refuseAgent();
    }

    const { action, address: sender, list } = end.value;

    return await approve(
      { ...write, body: JSON.stringify(end.value) },
      signal,
      async (account, url) => {
        const asked = new URL(endpoints.subscriptions.path, url);
        asked.search = new URLSearchParams({ account, sender }).toString();
        const response = await answer(new Request(asked));

        if (!response.ok) {
          return response;
        }

        const found = Option.match(decodeSubscriptions(await response.text()), {
          onNone: refuseAgent,
          onSome: (listed) => whyNotEnd(listed, end.value),
        });

        return found instanceof Response
          ? found
          : {
              account,
              action: `${action}Subscription` as const,
              count: found.count,
              list,
              sender,
            };
      }
    );
  };

  return {
    changeConversations,
    createLabel: pass,
    deleteLabel,
    endSubscription,
    renameLabel: pass,
  };
};
