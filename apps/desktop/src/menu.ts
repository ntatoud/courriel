import { app, Menu } from "electron";
import type { MenuItemConstructorOptions } from "electron";

import { m } from "@courriel/i18n/messages";
import type { Locale } from "@courriel/i18n/runtime";

const SEPARATOR = { type: "separator" } as const;

/** Electron names its roles in English only, so each one takes its label from the catalog. */
export const setMenu = (locale: Locale) => {
  const isMac = process.platform === "darwin";
  const language = { locale };
  const name = { name: app.name };

  const quit = { label: m.desktop_quit(name, language), role: "quit" } as const;

  const appMenu: MenuItemConstructorOptions = {
    label: app.name,
    submenu: [
      { label: m.desktop_about(name, language), role: "about" },
      SEPARATOR,
      { label: m.desktop_services({}, language), role: "services" },
      SEPARATOR,
      { label: m.desktop_hide(name, language), role: "hide" },
      { label: m.desktop_hide_others({}, language), role: "hideOthers" },
      { label: m.desktop_show_all({}, language), role: "unhide" },
      SEPARATOR,
      quit,
    ],
  };

  const menus: MenuItemConstructorOptions[] = [
    {
      label: m.desktop_file({}, language),
      submenu: [
        { label: m.desktop_close_window({}, language), role: "close" },
        ...(isMac ? [] : [SEPARATOR, quit]),
      ],
    },
    {
      label: m.desktop_edit({}, language),
      submenu: [
        { label: m.desktop_undo({}, language), role: "undo" },
        { label: m.desktop_redo({}, language), role: "redo" },
        SEPARATOR,
        { label: m.desktop_cut({}, language), role: "cut" },
        { label: m.desktop_copy({}, language), role: "copy" },
        { label: m.desktop_paste({}, language), role: "paste" },
        {
          label: m.desktop_paste_plain({}, language),
          role: "pasteAndMatchStyle",
        },
        { label: m.desktop_select_all({}, language), role: "selectAll" },
      ],
    },
    {
      label: m.desktop_view({}, language),
      submenu: [
        { label: m.desktop_reload({}, language), role: "reload" },
        { label: m.desktop_dev_tools({}, language), role: "toggleDevTools" },
        SEPARATOR,
        { label: m.desktop_zoom_reset({}, language), role: "resetZoom" },
        { label: m.desktop_zoom_in({}, language), role: "zoomIn" },
        { label: m.desktop_zoom_out({}, language), role: "zoomOut" },
        SEPARATOR,
        {
          label: m.desktop_full_screen({}, language),
          role: "togglefullscreen",
        },
      ],
    },
    {
      label: m.desktop_window({}, language),
      role: "window",
      submenu: [
        { label: m.desktop_minimize({}, language), role: "minimize" },
        { label: m.desktop_zoom({}, language), role: "zoom" },
        ...(isMac
          ? [
              SEPARATOR,
              { label: m.desktop_front({}, language), role: "front" } as const,
            ]
          : []),
      ],
    },
  ];

  Menu.setApplicationMenu(
    Menu.buildFromTemplate(isMac ? [appMenu, ...menus] : menus)
  );
};
