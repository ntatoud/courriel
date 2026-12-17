import { Schema } from "effect";

export const Correspondent = Schema.Struct({
  address: Schema.String,
  name: Schema.String,
});
