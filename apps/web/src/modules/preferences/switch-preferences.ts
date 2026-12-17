import { AGENTS_COOKIE } from "@courriel/contracts/agents";
import {
  createCookieStorage,
  createPreference,
} from "@courriel/ui/preferences";

export const createSwitchPreference = (
  cookie: string | null,
  name: string,
  defaultValue: "off" | "on"
) =>
  createPreference({
    attribute: `data-${name}`,
    defaultValue,
    storage: createCookieStorage(name, { cookie }),
    values: ["on", "off"],
  });

/** Whether new mail shows a notification: off until asked, since the browser then asks too. */
export const createNotificationsPreference = (cookie: string | null) =>
  createSwitchPreference(cookie, "notifications", "off");

/** Whether a message loads its images from the web at once, which tells its sender when it is read. */
export const createRemoteImagesPreference = (cookie: string | null) =>
  createSwitchPreference(cookie, "remote-images", "on");

/** Off until asked: whoever hosts the picture of a sender learns that someone looked at it. */
export const createSenderPicturesPreference = (cookie: string | null) =>
  createSwitchPreference(cookie, "sender-pictures", "off");

/** Whether a single key acts: someone who dictates, or whose hand rests on the keys, sets them off unwillingly. */
export const createShortcutsPreference = (cookie: string | null) =>
  createSwitchPreference(cookie, "shortcuts", "on");

export const createSidebarPreference = (cookie: string | null) =>
  createPreference({
    attribute: "data-sidebar",
    defaultValue: "expanded",
    storage: createCookieStorage("sidebar", { cookie }),
    values: ["expanded", "collapsed"],
  });

/** Whether agents may use the mail: off until asked. The desktop app follows its cookie, so its name must not change alone. */
export const createAgentsPreference = (cookie: string | null) =>
  createSwitchPreference(cookie, AGENTS_COOKIE, "off");
