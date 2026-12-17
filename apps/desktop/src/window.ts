import { BrowserWindow, nativeTheme, shell } from "electron";
import type { BrowserWindowConstructorOptions } from "electron";

import { BACKGROUND_COLOR } from "@courriel/brand/background-color";
import type { Locale } from "@courriel/i18n/runtime";

import { askToLeave } from "#/unsent.ts";

const EXTERNAL_PROTOCOLS = new Set(["http:", "https:", "mailto:"]);

const backgroundColor = () =>
  BACKGROUND_COLOR[nativeTheme.shouldUseDarkColors ? "dark" : "light"];

const openOutside = (url: string) => {
  if (EXTERNAL_PROTOCOLS.has(new URL(url).protocol)) {
    void shell.openExternal(url);
  }
};

const PAGE_HEADER_HEIGHT = 56;

const FRAME: BrowserWindowConstructorOptions =
  process.platform === "darwin"
    ? {
        minWidth: 440,
        titleBarOverlay: { height: PAGE_HEADER_HEIGHT },
        titleBarStyle: "hidden",
        trafficLightPosition: { x: 12, y: 21 },
      }
    : { minWidth: 360 };

export interface WindowOptions {
  readonly hidden: boolean;
  readonly language: () => Locale;
}

/** The app's window, on `origin`, opened when there is none: any other address opens in the browser. */
export const openWindow = (
  origin: string,
  { hidden, language }: WindowOptions
) => {
  const [opened] = BrowserWindow.getAllWindows();

  if (opened !== undefined) {
    return opened;
  }

  const window = new BrowserWindow({
    ...FRAME,
    backgroundColor: backgroundColor(),
    height: 800,
    minHeight: 480,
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

  void window.loadURL(origin);

  return window;
};

export const focusWindow = () => {
  const [window] = BrowserWindow.getAllWindows();

  if (window?.isMinimized() === true) {
    window.restore();
  }

  window?.focus();
};

export const showWindow = (origin: string, options: WindowOptions) => {
  const window = openWindow(origin, options);

  window.show();
  focusWindow();

  return window;
};
