import { Effect, Layer } from "effect";

import { mcpServer } from "#/mcp/server.ts";

const directory = process.argv[2] ?? "";

await Effect.runPromiseExit(Layer.launch(mcpServer(directory)));

process.exit();
