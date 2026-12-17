import { BrowserWindow, nativeTheme, shell } from "electron";

import { BACKGROUND_COLOR } from "@courriel/brand/background-color";

import { askToLeave } from "#/unsent.ts";

const EXTERNAL_PROTOCOLS = new Set(["http:", "https:", "mailto:"]);

const backgroundColor = () =>
  BACKGROUND_COLOR[nativeTheme.shouldUseDarkColors ? "dark" : "light"];

const openOutside = (url: string) => {
  if (EXTERNAL_PROTOCOLS.has(new URL(url).protocol)) {
    void shell.openExternal(url);
  }
};

interface WindowOptions {
  readonly hidden: boolean;
  readonly language: Parameters<typeof askToLeave>[1];
}

/** The app's window, on `origin`: any other address opens in the browser. */
export const openWindow = async (
  origin: string,
  { hidden, language }: WindowOptions
) => {
  const window = new BrowserWindow({
    backgroundColor: backgroundColor(),
    height: 800,
    minHeight: 480,
    minWidth: 360,
    name: "main",
    show: false,
    width: 1200,
    windowStatePersistence: true,
  });

  const followTheme = () => {
    window.setBackgroundColor(backgroundColor());
  };

  nativeTheme.on("updated", followTheme);
  window.once("closed", () => {
    nativeTheme.off("updated", followTheme);
  });

  if (!hidden) {
    window.once("ready-to-show", () => {
      window.show();
    });
  }

  askToLeave(window, language);
  window.webContents.setWindowOpenHandler(({ url }) => {
    openOutside(url);

    return { action: "deny" };
  });
  window.webContents.on("will-navigate", (event) => {
    if (new URL(event.url).origin !== origin) {
      event.preventDefault();
      openOutside(event.url);
    }
  });

  await window.loadURL(origin);
};

export const focusWindow = () => {
  const [window] = BrowserWindow.getAllWindows();

  if (window?.isMinimized() === true) {
    window.restore();
  }

  window?.focus();
};
