import { Schema } from "effect";

export const FILTERS = ["unread", "starred", "attachments"] as const;

export type Filter = (typeof FILTERS)[number];

/** A search goes through all the mail: `from` is the folder it started in, to narrow it there or go back. */
export const MailSearch = Schema.Struct({
  from: Schema.optionalKey(Schema.String),
  only: Schema.optionalKey(Schema.Array(Schema.Literals(FILTERS))),
  search: Schema.optionalKey(Schema.String),
});

const OPERATORS: Readonly<Record<Filter, string>> = {
  attachments: "has:attachment",
  starred: "is:starred",
  unread: "is:unread",
};

export const gmailQueryOf = ({
  only = [],
  search = "",
}: typeof MailSearch.Type) =>
  [search, ...only.map((filter) => OPERATORS[filter])].join(" ").trim();
