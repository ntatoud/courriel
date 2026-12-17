import { Effect, Schema } from "effect";

export class ToolRefused extends Schema.TaggedError<ToolRefused>()(
  "ToolRefused",
  { message: Schema.String }
) {}

/** Fails a tool with why it did nothing, in words the agent can act on. */
export const refuse = (message: string) =>
  Effect.fail(new ToolRefused({ message }));
