import { dialog, session } from "electron";

import { AGENTS_COOKIE } from "@courriel/contracts/agents";
import { m } from "@courriel/i18n/messages";
import type { Locale } from "@courriel/i18n/runtime";

/** Sets the Preference back to off, which the page follows, and tells the User the way in could not open. */
export const keepAgentsOut = async (origin: string, locale: Locale) => {
  await session.defaultSession.cookies.remove(origin, AGENTS_COOKIE);
  await dialog.showMessageBox({
    detail: m.desktop_agents_failed_detail({}, { locale }),
    message: m.desktop_agents_failed({}, { locale }),
    type: "error",
  });
};
