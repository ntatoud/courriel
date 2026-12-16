import path from "node:path";

import { app } from "electron";

import { DEV_NAME, DEV_PREFIX } from "#/dev-name.ts";

const ICON = path.join(import.meta.dirname, "../build/icon-dev.png");

/** Sets the dev app apart from the installed one: its name, its data, its windows' icon and title. */
export const takeDevIdentity = () => {
  app.setName(DEV_NAME);
  app.setPath("userData", path.join(app.getPath("appData"), "Courriel (dev)"));

  app.on("browser-window-created", (_created, window) => {
    if (process.platform !== "darwin") {
      window.setIcon(ICON);
    }

    window.on("page-title-updated", (event, title) => {
      event.preventDefault();
      window.setTitle(`${DEV_PREFIX} ${title}`);
    });
  });
};
