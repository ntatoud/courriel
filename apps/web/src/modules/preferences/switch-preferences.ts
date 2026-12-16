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
