import { Schema } from "effect";

/** The page of the list, kept in the URL of a message too so that its way back leads to it. */
export const PageSearch = Schema.toStandardSchemaV1(
  Schema.Struct({
    page: Schema.optionalKey(Schema.Int.check(Schema.isGreaterThan(0))),
  })
);
