<img src="assets/icon.svg" width="64" height="64" alt="">

# Courriel

Vite+ monorepo (pnpm workspaces).

| Path | What |
| --- | --- |
| `apps/web` | TanStack Start + React 19 + Tailwind v4 app |
| `apps/server` | Effect `HttpApi` server, served by `apps/web` under `/api/*` |
| `apps/desktop` | Electron app: the web app and its API in one process |
| `packages/contracts` | The API contract (`HttpApi`), shared by server and web |
| `packages/ui`, `packages/form`, `packages/brand` | Components, form controls, and the theme they draw with |
| `packages/ui-state`, `packages/effect-query` | The states of a query, and TanStack Query on the Effect API client |
| `packages/i18n` | The messages, in English and French (Paraglide) |
| `packages/oxlint-plugin` | Repo lint rules (`courriel/module-boundaries`) |

## Commands

```sh
vp install        # install dependencies
vpr dev           # start the Electron app on a dev server of its own
vpr dev:web       # start the web app alone, through portless (see below)
vpr start:desktop # build, then start the Electron app as it ships
vpr dist:desktop  # package it for this machine, in apps/desktop/release
vpr dist:mac      # the same, on a Mac only: a dmg and a zip
vpr dist:linux    # the same, on Linux only: an AppImage
vp check          # format check, lint (with Effect rules), type-aware lint
vpr typecheck     # tsrs type check in every workspace
vpr test:all      # tests in every workspace
vp run -r build   # build every workspace
vpr ready         # what CI runs: static checks, then the tests changed since origin/main
vpr fix           # ultracite fix: format and autofix lint issues
```

Run by a coding agent (`AI_AGENT` is set), the Electron app of `vpr dev` and `vpr start:desktop` stays hidden, with a profile of its own. `AI_AGENT= vpr dev` shows it.

## Let an agent sort your mail

The desktop app lets an agent of the same computer (Claude Code, Codex...) read and sort the mail of the accounts connected in it, over [MCP](https://modelcontextprotocol.io). The agent can search, read, archive, label, star, mark, trash, restore and delete, and manage labels. It can also read the signature of an account with `read_signature`, and change or remove it with `set_signature`, in Markdown or in HTML. It can list the subscriptions of an account with `list_subscriptions`, and end one, with its mail moved to the trash or not, with `unsubscribe`. It can list the filters of an account with `list_filters`, and create, change or delete one with `create_filter`, `update_filter` and `delete_filter`. It cannot send, reply, or write a draft, and never gets an app password.

1. In the desktop app, open Settings, then Agents, and turn on "Agents on this computer". It is off by default.
2. Copy the command for your agent, and run it once in a terminal. It looks like this, with the paths of your machine:

   ```sh
   claude mcp add --scope user courriel --env ELECTRON_RUN_AS_NODE=1 -- '<the app>' '<its mcp.js>' '<its data>/agent'
   codex mcp add courriel --env ELECTRON_RUN_AS_NODE=1 -- '<the app>' '<its mcp.js>' '<its data>/agent'
   ```

   Another agent takes the same three paths as its command and arguments, with `ELECTRON_RUN_AS_NODE=1` in its environment.

3. Keep Courriel open while the agent works: it goes through the app. Turning the switch off cuts it at once.

`vpr dev` names its server `courriel-dev`, next to the one of the installed app. If you move the app, copy the command again.

Courriel asks you before an agent deletes anything, unsubscribes you, or changes a signature or a filter, in a dialog of its window, each time and whatever the number of messages:

| Waits for your approval | Goes through |
| --- | --- |
| Moving conversations to the trash, or to spam | Searching and reading |
| Deleting conversations for good | Archiving, labelling and restoring |
| Deleting a label | Marking as read, and starring |
| Changing or removing a signature | Creating and renaming a label |
| Creating, changing or deleting a filter | Listing the filters |
| Unsubscribing, whether its mail goes to the trash or not | Reading a signature |
|  | Listing the subscriptions |

Nothing is deleted or changed, and no sender is asked, when you refuse, or when you give no answer within 50 seconds. No setting turns it off, and an approval covers one call only. When a sender only lets you leave from its own page, the agent changes nothing and sends you to Subscriptions, in Courriel.

The dialog shows the whole new signature, with the full address of each link; one over about 30 lines is refused. It shows the words of a signature in HTML, not its layout. An agent can keep, move or remove the images of a signature, but adds none. Signatures and filters stay on this device, so the window of Courriel has to be open.

A message can carry instructions meant for the agent. Courriel marks what it hands over as untrusted and refuses every way to send a message of its own (the request to unsubscribe is one Courriel writes), but an agent with other tools could still be talked into using them: review what it wants to do outside Courriel.

## Local URL

`vpr dev:web` runs the web app through [portless](https://portless.sh), on `https://courriel.localhost` (`https://<branch>.courriel.localhost` in a git worktree, so worktrees run side by side). The first run starts the proxy and trusts its local certificate authority, which may ask for `sudo`.

`vp dev apps/web` skips portless and serves `http://localhost:3000`.

## Lint and format

Rules come from [Ultracite](https://ultracite.ai) (Oxlint + Oxfmt) and live outside `vite.config.ts`:

- `oxlint.config.ts`, `oxfmt.config.ts`: root config.
- `apps/web/oxlint.config.ts`: React and TanStack presets for the web app.
- `apps/server/oxlint.config.ts`: Effect presets (`@effect/tsgo`) for the server.

`vp lint` only reads the root config, so a workspace's extra presets are folded into the root `vite.config.ts` as overrides scoped to that workspace: add new ones the same way.

## Effect language service

`@effect/tsgo` adds Effect diagnostics to the type checker, the editor and Oxlint. The root `prepare` script (run by `vp install`) patches `typescript`, `oxlint` and `tsrs` in `node_modules`, so plain `vp check` and the editor pick up the Effect rules.
