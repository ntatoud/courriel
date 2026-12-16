import { Result, Schema, SchemaTransformation } from "effect";
import { describe, expect, it } from "vite-plus/test";

import { optionalText } from "#/index.ts";

const Trimmed = Schema.String.pipe(
  Schema.decode(SchemaTransformation.trim())
).check(Schema.isMaxLength(5));

const Note = optionalText(Trimmed);

describe(optionalText, () => {
  it.each([[""], ["   "]])("reads %j, a blank field, as null", (text) => {
    expect(Schema.decodeUnknownSync(Note)(text)).toBeNull();
  });

  it("reads anything else through its schema", () => {
    expect(Schema.decodeUnknownSync(Note)(" blue ")).toBe("blue");
    expect(
      Result.isFailure(Schema.decodeUnknownResult(Note)("too long"))
    ).toBeTruthy();
  });

  it("writes null back as an empty field", () => {
    expect(Schema.encodeSync(Note)(null)).toBe("");
    expect(Schema.encodeSync(Note)("blue")).toBe("blue");
  });
});
