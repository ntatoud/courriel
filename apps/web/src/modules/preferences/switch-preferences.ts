import { AGENTS_COOKIE } from "@courriel/contracts/agents";
import {
  createCookieStorage,
  createPreference,
} from "@courriel/ui/preferences";

/** Whether new mail shows a notification: off until asked, since the browser then asks too. */
export const createNotificationsPreference = (cookie: string | null) =>
  createPreference({
    attribute: "data-notifications",
    defaultValue: "off",
    storage: createCookieStorage("notifications", { cookie }),
    values: ["on", "off"],
  });

/** Whether a message loads its images from the web at once, which tells its sender when it is read. */
export const createRemoteImagesPreference = (cookie: string | null) =>
  createPreference({
    attribute: "data-remote-images",
    defaultValue: "on",
    storage: createCookieStorage("remote-images", { cookie }),
    values: ["on", "off"],
  });

/** Off until asked: whoever hosts the picture of a sender learns that someone looked at it. */
export const createSenderPicturesPreference = (cookie: string | null) =>
  createPreference({
    attribute: "data-sender-pictures",
    defaultValue: "off",
    storage: createCookieStorage("sender-pictures", { cookie }),
    values: ["on", "off"],
  });

export const createSidebarPreference = (cookie: string | null) =>
  createPreference({
    attribute: "data-sidebar",
    defaultValue: "expanded",
    storage: createCookieStorage("sidebar", { cookie }),
    values: ["expanded", "collapsed"],
  });

/** Whether agents may use the mail: off until asked. The desktop app follows its cookie, so its name must not change alone. */
export const createAgentsPreference = (cookie: string | null) =>
  createPreference({
    attribute: "data-agents",
    defaultValue: "off",
    storage: createCookieStorage(AGENTS_COOKIE, { cookie }),
    values: ["on", "off"],
  });
