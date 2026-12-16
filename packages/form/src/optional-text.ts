import { Schema, SchemaTransformation } from "effect";

const blankAsNull = SchemaTransformation.transform<string | null, string>({
  decode: (text) => (text.trim() === "" ? null : text),
  encode: (text) => text ?? "",
});

/**
 * The schema of a text field that may stay empty: a blank field decodes to `null`, anything else goes through
 * `schema`. `null` encodes back to an empty field.
 */
export const optionalText = <S extends Schema.Codec<string, string>>(
  schema: S
) =>
  Schema.String.pipe(
    Schema.decodeTo(Schema.NullOr(Schema.String), blankAsNull),
    Schema.decodeTo(Schema.NullOr(schema))
  );
