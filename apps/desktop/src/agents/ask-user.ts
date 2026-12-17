import { dialog } from "electron";

import { m } from "@courriel/i18n/messages";

import { approvalText } from "#/agents/approval-text.ts";
import type { AskUser } from "#/agents/approval.ts";
import { showWindow } from "#/window.ts";
import type { WindowOptions } from "#/window.ts";

const CANCEL = 0;
const APPROVE = 1;

/** Asks in a dialog of the app's window, brought back first. A `hidden` app asks nothing, as nobody could answer. */
export const askUser =
  (origin: string, options: WindowOptions) =>
  async (...[deletion, signal]: Parameters<AskUser>) => {
    if (options.hidden) {
      return "unanswered";
    }

    const locale = options.language();

    // WARNING: without a window, macOS blocks the whole app on the dialog, and no signal closes it.
    const { response } = await dialog.showMessageBox(
      showWindow(origin, options),
      {
        ...approvalText(deletion, locale),
        buttons: [
          m.common_cancel({}, { locale }),
          m.desktop_approve({}, { locale }),
        ],
        cancelId: CANCEL,
        defaultId: CANCEL,
        noLink: true,
        signal,
        type: "warning",
      }
    );

    return response === APPROVE ? "approved" : "refused";
  };
