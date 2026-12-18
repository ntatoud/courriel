import { QueryClient } from "@tanstack/react-query";
import { Deferred, Effect } from "effect";
import { describe, expect, it, onTestFinished } from "vite-plus/test";
import { page, userEvent } from "vite-plus/test/browser";

import {
  answers,
  CONVERSATIONS,
  MAILBOX,
  message,
  readChange,
  renderMail,
  stubMail,
  summary,
} from "#/lib/test-mail.tsx";
import { heldBack, stubApi } from "#/lib/test-utils.tsx";
import { TriageProvider } from "#/modules/mail/triage-provider.tsx";

const FAILED = { status: 500 } as const;

const held = () => {
  const answered = Effect.runSync(Deferred.make<typeof FAILED>());

  const release = () => {
    Effect.runSync(Deferred.succeed(answered, FAILED));
  };

  onTestFinished(release);

  return {
    answer: async () => await Effect.runPromise(Deferred.await(answered)),
    release,
  };
};

const row = (name: RegExp) => page.getByRole("link", { name });

const inMain = (name: string) =>
  page.getByRole("main").getByRole("button", { name });

const APP_STALE_MS = 30_000;

const drawn = async () => {
  await Effect.runPromise(
    Effect.callback<null>((resume) => {
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          resume(Effect.succeed(null));
        });
      });
    })
  );
};

const DESKTOP = [1280, 800] as const;

const MORE = 1;

const asInTheApp = () => ({
  client: new QueryClient({
    defaultOptions: { queries: { retryDelay: 0, staleTime: APP_STALE_MS } },
  }),
});

const DATES = new Map([
  ["8", "2026-01-05T09:00:00.000Z"],
  ["9", "2026-01-04T09:00:00.000Z"],
]);

const stubOldMail = async (
  folder: string,
  {
    refused = null,
    waits = {},
  }: {
    readonly refused?: string | null;
    readonly waits?: Readonly<Record<string, Promise<void>>>;
  } = {}
) => {
  await page.viewport(...DESKTOP);

  const subjects = { 1: "Invoice", 8: "Deeds", 9: "Lease" };

  const places = new Map([
    ["1", "inbox"],
    ["8", folder],
    ["9", folder],
  ]);

  const read = new Set(["8"]);

  const listed = (asked: string | undefined) =>
    Object.entries(subjects).flatMap(([id, subject]) =>
      places.get(id) === asked
        ? [
            {
              ...summary(id, subject),
              date: DATES.get(id) ?? message.date,
              folders: asked === "inbox" ? ["inbox"] : [],
              unread: !read.has(id),
            },
          ]
        : []
    );

  const log: string[] = [];

  const change = ({ action, ids }: ReturnType<typeof readChange>) => {
    for (const id of action._tag === refused ? [] : ids) {
      if (action._tag === "MarkRead") {
        read.add(id);
      } else {
        places.set(id, action._tag === "Restore" ? "inbox" : "trash");
      }
    }
  };

  const answerChange = async (asked: ReturnType<typeof readChange>) => {
    const { _tag: action } = asked.action;
    await waits[action];
    change(asked);
    log.push(action);

    return action === refused ? FAILED : { status: 204 };
  };

  const pageOf = ({
    before,
    folder: asked,
  }: Readonly<Record<string, string>>) => {
    log.push(`list ${asked}`);

    return before === undefined
      ? { conversations: listed(asked), next: MORE }
      : { conversations: [], next: null };
  };

  const conversation = async (id: string) => {
    await waits[id];

    return {
      folders: [],
      id,
      messages: [{ ...message, uid: Number(id), unread: !read.has(id) }],
      subject: `Subject ${id}`,
    };
  };

  stubApi(async ({ body, method, path, query = {} }) => {
    if (method !== "GET") {
      return await answerChange(readChange(body));
    }

    if (path === CONVERSATIONS) {
      return { body: pageOf(query), status: 200 };
    }

    return {
      body:
        answers.get(path) ?? (await conversation(path.split("/").at(-1) ?? "")),
      status: 200,
    };
  });

  return { log };
};

const moveDeedsBack = async () => {
  const router = await renderMail(undefined, asInTheApp());
  await expect.element(row(/Invoice/u)).toBeVisible();

  router.history.push(`${MAILBOX}/trash/8`);
  await userEvent.click(inMain("Move to the inbox"));
  await expect.element(row(/Deeds/u)).not.toBeInTheDocument();

  return router;
};

const FOLDERS = "/api/mail/folders";

const BILLS = "label:Work/Bills";

const counted = (id: string, name: string, unread: number) => ({
  id,
  name,
  role: id === BILLS ? null : id,
  total: 20,
  unread,
});

const stubCounts = async () => {
  await page.viewport(...DESKTOP);

  const letters = [
    {
      ...summary("1", "Invoice"),
      folders: ["inbox", BILLS],
      unreadIn: ["inbox", BILLS],
    },
    summary("2", "Lunch"),
    { ...summary("3", "Novels"), primary: false, unreadIn: [] },
    {
      ...summary("5", "Photos"),
      folders: ["inbox", BILLS],
      unread: false,
      unreadIn: [],
    },
    {
      ...summary("6", "Coupon"),
      folders: ["inbox", BILLS],
      primary: false,
      unread: false,
      unreadIn: [],
    },
  ];

  const scams = [{ ...summary("4", "Prize"), folders: [], unreadIn: ["spam"] }];

  const gmail = heldBack();
  let after: typeof gmail.until | undefined;

  stubApi(({ method, path, query }) => {
    if (method !== "GET") {
      after = gmail.until;

      return { status: 204 };
    }

    if (path === CONVERSATIONS) {
      return {
        after,
        body: {
          conversations: query?.folder === "spam" ? scams : letters,
          next: null,
        },
        status: 200,
      };
    }

    return {
      after,
      body:
        path === FOLDERS
          ? [
              counted("inbox", "INBOX", 7),
              counted("spam", "Spam", 5),
              counted(BILLS, "Work/Bills", 4),
            ]
          : (answers.get(path) ?? {
              folders: ["inbox", BILLS],
              id: "1",
              messages: [message],
              subject: "Invoice",
            }),
      status: 200,
    };
  });
};

const choose = async (subject: RegExp, act: string) => {
  await userEvent.click(row(subject), { button: "right" });
  await userEvent.click(page.getByRole("menuitem", { name: act }));
};

const counts = () =>
  page
    .getByRole("navigation", { name: "Folders" })
    .getByRole("link")
    .filter({ hasNotText: "Subscriptions" })
    .elements()
    .map(({ textContent }) =>
      Number(/(?<count>\d) unread/u.exec(textContent)?.[1])
    );

describe(TriageProvider, () => {
  it.each([
    { act: "Mark as read", after: [6, 5, 3], subject: /Invoice/u },
    { act: "Mark as unread", after: [8, 5, 5], subject: /Photos/u },
    { act: "Mark as read", after: [7, 5, 4], subject: /Novels/u },
    { act: "Mark as unread", after: [7, 5, 5], subject: /Coupon/u },
    {
      act: "Mark as read",
      after: [7, 4, 4],
      folder: "spam",
      subject: /Prize/u,
    },
  ])(
    "changes the counts that hold a conversation before Gmail lists them again: $act $subject",
    async ({ act, after, folder = "inbox", subject }) => {
      await stubCounts();
      await renderMail(`${MAILBOX}/${folder}`);

      await choose(subject, act);

      await expect.poll(counts).toStrictEqual(after);
    }
  );

  it.each([
    { act: "Archive", after: [6, 5, 4], subject: /Invoice/u },
    { act: "Move to Trash", after: [6, 5, 3], subject: /Invoice/u },
    { act: "Archive", after: [7, 5, 4], subject: /Novels/u },
    { act: "Move to Trash", after: [7, 5, 4], subject: /Novels/u },
  ])(
    "puts the counts back on Undo: $act $subject",
    async ({ act, after, subject }) => {
      await stubCounts();
      await renderMail();

      await choose(subject, act);
      await expect.poll(counts).toStrictEqual(after);

      await userEvent.click(page.getByRole("button", { name: "Undo" }));
      await expect.poll(counts).toStrictEqual([7, 5, 4]);
    }
  );

  it("counts once a conversation opened, whose effects React runs twice in development", async () => {
    await stubCounts();
    await renderMail(`${MAILBOX}/${encodeURIComponent(BILLS)}`, {
      isStrict: true,
    });
    await expect.poll(counts).toStrictEqual([7, 5, 4]);

    await userEvent.click(row(/Invoice/u));

    await expect.poll(counts).not.toStrictEqual([7, 5, 4]);
    expect(counts()).toStrictEqual([6, 5, 3]);
  });

  it("counts each conversation once when it takes back several, filed apart", async () => {
    await stubCounts();
    await renderMail();

    const boxes = page.getByRole("checkbox", {
      name: "Select the conversation",
    });

    await userEvent.hover(row(/Invoice/u));
    await userEvent.click(boxes.first());
    await userEvent.click(boxes.last(), { modifiers: ["Shift"] });
    await choose(/Lunch/u, "Archive");
    await expect.poll(counts).toStrictEqual([5, 5, 4]);

    await userEvent.click(page.getByRole("button", { name: "Undo" }));
    await expect.poll(counts).toStrictEqual([7, 5, 4]);
  });

  it("marks a conversation read once it is open", async () => {
    const sent = await stubMail();

    await renderMail(`${MAILBOX}/inbox/1`);

    await expect
      .poll(() => sent.map(({ body }) => body))
      .toStrictEqual([
        {
          action: { _tag: "MarkRead", read: true },
          folder: "inbox",
          ids: ["1"],
        },
      ]);
  });

  it("archives the open conversation before Gmail answers, and opens the next", async () => {
    await stubMail(held().answer);
    const router = await renderMail(`${MAILBOX}/inbox/1`);
    await expect.element(row(/Invoice/u)).toBeVisible();

    await userEvent.click(inMain("Archive"));

    await expect.element(row(/Invoice/u)).not.toBeInTheDocument();
    expect(router.state.location.pathname).toBe(`${MAILBOX}/inbox/2`);
  });

  it("brings an archived conversation back on Undo", async () => {
    const sent = await stubMail();
    await renderMail();

    await userEvent.hover(row(/Lunch/u));
    await userEvent.click(page.getByRole("button", { name: "Archive" }));
    await userEvent.click(page.getByRole("button", { name: "Undo" }));

    await expect.element(row(/Lunch/u)).toBeVisible();
    await expect
      .poll(() => sent.map(({ body }) => body))
      .toStrictEqual([
        {
          action: { _tag: "File", add: [], remove: ["inbox"] },
          folder: "inbox",
          ids: ["2"],
        },
        {
          action: { _tag: "File", add: ["inbox"], remove: [] },
          folder: "all",
          ids: ["2"],
        },
      ]);
  });

  it("groups the changes made one after the other in one notice, whose Undo takes them all back", async () => {
    await stubMail();
    await renderMail();

    await userEvent.hover(row(/Lunch/u));
    await userEvent.click(page.getByRole("button", { name: "Archive" }));
    await expect.element(row(/Lunch/u)).not.toBeInTheDocument();
    await userEvent.hover(row(/Invoice/u));
    await userEvent.click(page.getByRole("button", { name: "Move to Trash" }));
    await expect.element(row(/Invoice/u)).not.toBeInTheDocument();

    await expect
      .element(page.getByRole("listitem", { name: "2 changes" }))
      .toBeVisible();
    expect(page.getByRole("button", { name: "Undo" }).elements()).toHaveLength(
      1
    );

    await userEvent.click(page.getByRole("button", { name: "Undo" }));

    await expect.element(row(/Lunch/u)).toBeVisible();
    await expect.element(row(/Invoice/u)).toBeVisible();
  });

  it("keeps an archived conversation gone from a list read again before Gmail answers", async () => {
    const gmail = held();
    await stubMail(gmail.answer);
    const app = asInTheApp();
    await renderMail(undefined, app);

    await userEvent.hover(row(/Lunch/u));
    await userEvent.click(page.getByRole("button", { name: "Archive" }));
    await expect.element(row(/Lunch/u)).not.toBeInTheDocument();
    await app.client.refetchQueries({ type: "active" });
    await drawn();

    expect(row(/Lunch/u).query()).toBeNull();
  });

  it("puts back what Gmail refused to move, and says so", async () => {
    const gmail = held();
    await stubMail(gmail.answer);
    await renderMail();

    await userEvent.hover(row(/Lunch/u));
    await userEvent.click(page.getByRole("button", { name: "Move to Trash" }));
    await expect.element(row(/Lunch/u)).not.toBeInTheDocument();

    gmail.release();

    await expect
      .element(page.getByText("Gmail did not take the change. Try again."))
      .toBeVisible();
    await expect.element(row(/Lunch/u)).toBeVisible();
  });

  it("files every conversation between two ticked with Shift under a label", async () => {
    const sent = await stubMail();
    await renderMail();

    const boxes = page.getByRole("checkbox", {
      name: "Select the conversation",
    });

    await userEvent.hover(row(/Invoice/u));
    await userEvent.click(boxes.first());
    await userEvent.click(boxes.last(), { modifiers: ["Shift"] });
    await expect
      .element(page.getByRole("status", { name: "3 selected" }))
      .toBeVisible();

    await userEvent.click(page.getByRole("button", { name: "More actions" }));
    await userEvent.click(page.getByRole("menuitem", { name: "Move to" }));
    await userEvent.click(page.getByRole("menuitem", { name: "Work/Bills" }));

    await expect
      .poll(() => sent.map(({ body }) => body))
      .toStrictEqual([
        {
          action: {
            _tag: "File",
            add: ["label:Work/Bills"],
            remove: ["inbox"],
          },
          folder: "inbox",
          ids: ["1", "2", "3"],
        },
      ]);
  });

  it("asks before it deletes for good", async () => {
    const sent = await stubMail();
    await renderMail(`${MAILBOX}/trash`);

    await userEvent.hover(row(/Lunch/u));
    await userEvent.click(
      page.getByRole("checkbox", { name: "Select the conversation" }).nth(1)
    );
    await userEvent.click(
      page.getByRole("button", { name: "Delete for good" })
    );
    await userEvent.click(page.getByRole("button", { name: "Cancel" }));
    await expect.element(page.getByRole("alertdialog")).not.toBeInTheDocument();
    expect(sent).toStrictEqual([]);

    await userEvent.click(
      page.getByRole("button", { name: "Delete for good" })
    );
    await userEvent.click(
      page
        .getByRole("alertdialog")
        .getByRole("button", { name: "Delete for good" })
    );

    await expect.element(row(/Lunch/u)).not.toBeInTheDocument();
  });

  it("answers and files a conversation from a right-click, without opening it", async () => {
    const sent = await stubMail();
    const router = await renderMail();

    await userEvent.click(row(/Lunch/u), { button: "right" });
    await userEvent.click(page.getByRole("menuitem", { name: "Reply" }));
    await expect
      .element(page.getByRole("dialog").getByText("grace@example.com").first())
      .toBeVisible();

    await userEvent.click(row(/Lunch/u), { button: "right" });
    await userEvent.click(page.getByRole("menuitem", { name: "Move to" }));
    await userEvent.click(page.getByRole("menuitem", { name: "Work/Bills" }));

    await expect.element(row(/Lunch/u)).not.toBeInTheDocument();
    expect(router.state.location.pathname).toBe(`${MAILBOX}/inbox`);
    await expect
      .poll(() => sent.map(({ body }) => body))
      .toStrictEqual([
        {
          action: {
            _tag: "File",
            add: ["label:Work/Bills"],
            remove: ["inbox"],
          },
          folder: "inbox",
          ids: ["2"],
        },
      ]);
  });

  it("acts on the whole selection from a right-click in it, on one row outside it", async () => {
    const sent = await stubMail();
    await renderMail();

    const boxes = page.getByRole("checkbox", {
      name: "Select the conversation",
    });

    await userEvent.hover(row(/Invoice/u));
    await userEvent.click(boxes.first());
    await userEvent.click(boxes.nth(1));

    await userEvent.click(row(/Photos/u), { button: "right" });
    await expect
      .element(page.getByRole("menuitem", { name: "Forward" }))
      .toBeVisible();
    await userEvent.keyboard("{Escape}");
    await expect.element(page.getByRole("menu")).not.toBeInTheDocument();

    await userEvent.click(row(/Lunch/u), { button: "right" });
    await userEvent.click(
      page.getByRole("menuitem", { name: "Move to Trash" })
    );

    await expect
      .poll(() => sent.map(({ body }) => body))
      .toStrictEqual([
        { action: { _tag: "Trash" }, folder: "inbox", ids: ["1", "2"] },
      ]);
  });

  it("shows in the inbox an old conversation back from trash, the next one read before Gmail answers", async () => {
    const gmail = heldBack();

    const { log } = await stubOldMail("trash", {
      waits: { Restore: gmail.until },
    });

    const router = await moveDeedsBack();

    await expect
      .element(page.getByRole("heading", { name: "Subject 9" }))
      .toBeVisible();
    gmail.letGo();
    await expect.poll(() => log).toContain("MarkRead");
    router.history.push(`${MAILBOX}/inbox`);

    await expect.element(row(/Deeds/u)).toBeVisible();
  });

  it("shows in the inbox an old conversation back from trash, the next one read once Gmail has moved it", async () => {
    const gmail = heldBack();
    const { log } = await stubOldMail("trash", { waits: { 9: gmail.until } });
    const router = await moveDeedsBack();

    await expect
      .poll(() => log.slice(log.indexOf("Restore")))
      .toContain("list trash");
    gmail.letGo();
    await expect.poll(() => log).toContain("MarkRead");
    router.history.push(`${MAILBOX}/inbox`);

    await expect.element(row(/Deeds/u)).toBeVisible();
  });

  it("puts back what Gmail refused to move, the next one read meanwhile", async () => {
    const gmail = heldBack();

    const { log } = await stubOldMail("inbox", {
      refused: "Trash",
      waits: { Trash: gmail.until },
    });

    await renderMail(`${MAILBOX}/inbox/8`, asInTheApp());

    await userEvent.click(inMain("Move to Trash"));
    await expect.element(row(/Deeds/u)).not.toBeInTheDocument();
    await expect
      .element(page.getByRole("heading", { name: "Subject 9" }))
      .toBeVisible();
    gmail.letGo();
    await expect.poll(() => log).toContain("MarkRead");

    await expect.element(row(/Deeds/u)).toBeVisible();
  });
});
