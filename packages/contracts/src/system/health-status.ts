import { Schema } from "effect";

export class HealthStatus extends Schema.Class<
  HealthStatus,
  { readonly brand: unique symbol }
>("HealthStatus")({
  status: Schema.Literal("ok"),
  uptimeMs: Schema.Finite,
}) {}
