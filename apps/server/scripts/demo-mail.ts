import type { Seed } from "#/test/gmail/store.ts";

const HOUR_MS = 3_600_000;

const SEEN = [String.raw`\Seen`];
const STARRED = [String.raw`\Seen`, String.raw`\Flagged`];
const INBOX = String.raw`\Inbox`;
const SENT = String.raw`\Sent`;

export const DEMO_EMAIL = "ada@example.com";

const ADA = `Ada Lovelace <${DEMO_EMAIL}>`;
const GRACE = "Grace Hopper <grace@example.com>";
const LINUS = "Linus Pauling <linus@example.org>";
const MARIE = "Marie Curie <marie@example.org>";

const PEOPLE = [GRACE, MARIE, LINUS] as const;

interface Letter {
  readonly attachments?: readonly (readonly [name: string, type: string])[];
  readonly category?: Seed["category"];
  readonly flags?: readonly string[];
  readonly from: string;
  readonly headers?: Readonly<Record<string, string>>;
  readonly hoursAgo: number;
  readonly html?: string;
  readonly labels?: readonly string[];
  readonly place?: Seed["place"];
  readonly subject: string;
  readonly text: string;
  readonly thread: number;
  readonly to?: string;
}

const encoded = (text: string) =>
  `=?UTF-8?B?${Buffer.from(text).toString("base64")}?=`;

const part = (
  type: string,
  content: string,
  disposition: readonly string[] = []
) =>
  [
    "--demo",
    `Content-Type: ${type}`,
    ...disposition,
    "Content-Transfer-Encoding: base64",
    "",
    Buffer.from(content).toString("base64"),
  ].join("\r\n");

const bodyOf = ({ html, text }: Letter) =>
  html === undefined
    ? part("text/plain; charset=utf-8", text)
    : part("text/html; charset=utf-8", html);

const sourceOf = (letter: Letter, date: Date) =>
  [
    `From: ${letter.from}`,
    `To: ${letter.to ?? ADA}`,
    `Subject: ${encoded(letter.subject)}`,
    `Date: ${date.toUTCString()}`,
    `Message-ID: <${letter.thread}-${letter.hoursAgo}@example.com>`,
    ...Object.entries(letter.headers ?? {}).map(
      ([name, value]) => `${name}: ${value}`
    ),
    "MIME-Version: 1.0",
    'Content-Type: multipart/mixed; boundary="demo"',
    "",
    bodyOf(letter),
    ...(letter.attachments ?? []).map(([name, type]) =>
      part(type, `${name}\n`.repeat(letter.text.length), [
        `Content-Disposition: attachment; filename="${name}"`,
      ])
    ),
    "--demo--",
    "",
  ].join("\r\n");

const newsletter = `<table width="100%" style="background:#f4f1ea;font-family:Georgia,serif"><tr><td align="center" style="padding:32px 16px"><table style="max-width:560px;background:#fff"><tr><td style="padding:32px"><p style="margin:0;color:#b4532a;font-size:13px">No. 214</p><h1 style="margin:8px 0 16px;font-size:28px;line-height:1.2">Why good tools disappear</h1><p>The best interface is the one you stop noticing. This week: three essays on software that gets out of the way, and a map of every lighthouse in Brittany.</p><p><a href="https://example.com/read" style="display:inline-block;background:#22211f;color:#fff;padding:12px 20px;text-decoration:none">Read the issue</a></p><hr style="border:0;border-top:1px solid #e5e0d5;margin:24px 0"><p style="color:#777;font-size:13px">You get this letter because you signed up on example.com.</p></td></tr></table></td></tr></table>`;

const RECENT: readonly Letter[] = [
  {
    from: GRACE,
    hoursAgo: 0.4,
    html: `<p>Hi Ada,</p><p>The numbers hold up. I'd only move the launch to <b>Thursday 14th</b>, so the team in Lyon has two full days to test.</p><p>Can you confirm by tonight?</p><p>Grace</p><div class="gmail_quote"><p>On Tue, Ada Lovelace wrote:</p><blockquote>Here is the second draft of the plan, with the budget on page 3.</blockquote></div>`,
    labels: [INBOX, "Work/Launch"],
    subject: "Launch plan, second draft",
    text: "",
    thread: 101,
  },
  {
    attachments: [
      ["launch-plan-v2.pdf", "application/pdf"],
      ["budget.xlsx", "application/vnd.ms-excel"],
    ],
    flags: SEEN,
    from: ADA,
    hoursAgo: 5,
    labels: [SENT],
    subject: "Launch plan, second draft",
    text: "Hi Grace,\n\nHere is the second draft of the plan, with the budget on page 3.\nThe open question is the date: https://example.com/calendar\n\nAda",
    thread: 101,
    to: GRACE,
  },
  {
    from: MARIE,
    hoursAgo: 2,
    labels: [INBOX],
    subject: "Déjeuner jeudi ?",
    text: "Salut Ada,\n\nOn se retrouve jeudi à 12 h 30 près du labo ? Je réserve pour quatre.\n\nMarie",
    thread: 102,
  },
  {
    flags: SEEN,
    from: "The Quiet Web <letters@example.net>",
    headers: {
      "List-Unsubscribe": "<https://example.net/leave>",
    },
    hoursAgo: 7,
    html: newsletter,
    labels: [INBOX, "Reading"],
    subject: "No. 214: Why good tools disappear",
    text: "",
    thread: 103,
  },
  {
    attachments: [["ticket.pdf", "application/pdf"]],
    flags: STARRED,
    from: "Night Trains <tickets@example.net>",
    hoursAgo: 27,
    labels: [INBOX, "Travel"],
    subject: "Your ticket to Vienna",
    text: "Paris Gare de l'Est, 19:12\nWien Hauptbahnhof, 09:58\n\nCoach 14, berth 32. The ticket is attached.",
    thread: 104,
  },
  {
    from: LINUS,
    hoursAgo: 30,
    labels: [INBOX],
    subject: "Re: Review of chapter four",
    text: "I read it twice. The argument in section 2 is the strongest of the book, but the example about crystals needs a figure.\n\nOn Monday, Ada Lovelace wrote:\n> Would you have a look at chapter four?",
    thread: 105,
  },
  {
    flags: SEEN,
    from: ADA,
    hoursAgo: 54,
    labels: [SENT],
    subject: "Review of chapter four",
    text: "Would you have a look at chapter four?",
    thread: 105,
    to: `${LINUS}, ${MARIE}`,
  },
  {
    flags: SEEN,
    from: "Bank of Example <no-reply@example.net>",
    hoursAgo: 76,
    labels: [INBOX, "Work/Bills"],
    subject: "Your statement for November is ready",
    text: "Your statement is ready in your account.",
    thread: 106,
  },
  {
    flags: [String.raw`\Seen`, String.raw`\Draft`],
    from: ADA,
    hoursAgo: 80,
    labels: [String.raw`\Draft`],
    subject: "Ideas for the retreat",
    text: "Three places, all reachable by train:",
    thread: 107,
    to: MARIE,
  },
  {
    from: "Lucky Draw <winner@example.net>",
    hoursAgo: 12,
    place: "spam",
    subject: "You have been selected",
    text: "Claim your prize now.",
    thread: 108,
  },
];

const AUTOMATIC: readonly Letter[] = [
  {
    category: "promotions",
    from: "Harbour Books <offers@books.example>",
    headers: {
      "List-Unsubscribe": "<https://example.com/leave?id=42>",
      "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
    },
    hoursAgo: 1,
    labels: [INBOX],
    subject: "Three novels for the price of two",
    text: "Until Sunday, in every shop and online.",
    thread: 120,
  },
  {
    category: "social",
    from: "Chess Circle <notify@chess.example>",
    hoursAgo: 3,
    labels: [INBOX],
    subject: "Grace moved her bishop",
    text: "It is your turn to play.",
    thread: 121,
  },
  {
    category: "promotions",
    from: "Night Trains <news@trains.example>",
    hoursAgo: 4,
    labels: [INBOX],
    subject: "Berlin from 29 euros",
    text: "The winter timetable is open.",
    thread: 122,
  },
  {
    category: "promotions",
    flags: SEEN,
    from: "Green Grocer <hello@grocer.example>",
    hoursAgo: 26,
    labels: [INBOX],
    subject: "This week's basket",
    text: "Leeks, pears and a recipe for both.",
    thread: 123,
  },
  {
    category: "updates",
    from: "Parcel Post <track@parcels.example>",
    hoursAgo: 6,
    labels: [INBOX],
    subject: "Your parcel arrives tomorrow",
    text: "Between 9:00 and 12:00.",
    thread: 124,
  },
  {
    category: "forums",
    from: "Analysts List <analysts@lists.example>",
    headers: {
      "List-Unsubscribe":
        "<mailto:leave@lists.example?subject=Leave%20analysts&body=Please>",
    },
    hoursAgo: 29,
    labels: [INBOX],
    subject: "[analysts] Bernoulli numbers, once more",
    text: "I think note G has the answer.",
    thread: 125,
  },
];

const SUBJECTS = [
  "Notes from Monday's meeting",
  "Photos du week-end",
  "Question about the invoice",
  "Compte rendu de la réunion",
  "New version of the logo",
  "Réservation confirmée",
] as const;

const OLDER_COUNT = 90;
const OLDER_FROM_HOURS = 100;
const OLDER_EVERY_HOURS = 19;
const FIRST_OLDER_THREAD = 200;

const older = Array.from({ length: OLDER_COUNT }, (_, index) => ({
  flags: SEEN,
  from: PEOPLE[index % PEOPLE.length] ?? GRACE,
  hoursAgo: OLDER_FROM_HOURS + index * OLDER_EVERY_HOURS,
  labels: [INBOX],
  subject: SUBJECTS[index % SUBJECTS.length] ?? "",
  text: "Here is what we said, and what is left to do before the end of the month.",
  thread: FIRST_OLDER_THREAD + index,
}));

export const DEMO_LABELS = [
  "Reading",
  "Travel",
  "Work",
  "Work/Bills",
  "Work/Launch",
];

const seedsOf = (letters: readonly Letter[], now: Date) =>
  letters
    .toSorted((one, other) => other.hoursAgo - one.hoursAgo)
    .map((letter: Letter) => {
      const date = new Date(now.getTime() - letter.hoursAgo * HOUR_MS);

      return {
        category: letter.category,
        date: date.toISOString(),
        flags: letter.flags ?? [],
        labels: letter.labels ?? [],
        place: letter.place ?? "all",
        source: sourceOf(letter, date),
        thread: String(letter.thread),
      } satisfies Seed;
    });

/** The demo's mail, dated from `now` so that its days always read as recent. */
export const demoMail = (now: Date) =>
  seedsOf([...RECENT, ...AUTOMATIC, ...older], now);

export const DEMO_WORK_EMAIL = "ada@engines.example";

export const DEMO_WORK_LABELS = ["Clients", "Payroll"];

const WORK = [
  {
    from: "Charles Babbage <charles@engines.example>",
    hoursAgo: 1,
    labels: [INBOX, "Clients"],
    subject: "The mill is ready for a first run",
    text: "Ada,\n\nThe mill turns without a hitch. Will you bring the cards tomorrow?\n\nCharles",
    thread: 501,
    to: DEMO_WORK_EMAIL,
  },
  {
    flags: SEEN,
    from: "Mary Somerville <mary@engines.example>",
    hoursAgo: 20,
    labels: [INBOX],
    subject: "Notes for the board",
    text: "The notes are in the shared folder.",
    thread: 502,
    to: DEMO_WORK_EMAIL,
  },
] as const satisfies readonly Letter[];

export const demoWorkMail = (now: Date) => seedsOf(WORK, now);
