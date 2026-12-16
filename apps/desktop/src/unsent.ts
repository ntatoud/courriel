import { dialog } from "electron";
import type { BrowserWindow } from "electron";

import { m } from "@courriel/i18n/messages";
import type { Locale } from "@courriel/i18n/runtime";

const STAY = 0;
const LEAVE = 1;

/** WARNING: where a browser asks, Electron keeps the window open without a word when the page has something unsent. */
export const askToLeave = (window: BrowserWindow, language: () => Locale) => {
  window.webContents.on("will-prevent-unload", (event) => {
    const options = { locale: language() };

    const answer = dialog.showMessageBoxSync(window, {
      buttons: [m.desktop_stay({}, options), m.desktop_leave({}, options)],
      cancelId: STAY,
      defaultId: STAY,
      detail: m.desktop_unsent_detail({}, options),
      message: m.desktop_unsent({}, options),
      type: "warning",
    });

    if (answer === LEAVE) {
      event.preventDefault();
    }
  });
};
