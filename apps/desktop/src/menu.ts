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

  const item = <Role extends MenuItemConstructorOptions["role"]>(
    label: typeof m.desktop_undo,
    role: Role
  ) => ({ label: label({}, language), role });

  const quit = { label: m.desktop_quit(name, language), role: "quit" } as const;

  const appMenu: MenuItemConstructorOptions = {
    label: app.name,
    submenu: [
      { label: m.desktop_about(name, language), role: "about" },
      SEPARATOR,
      item(m.desktop_services, "services"),
      SEPARATOR,
      { label: m.desktop_hide(name, language), role: "hide" },
      item(m.desktop_hide_others, "hideOthers"),
      item(m.desktop_show_all, "unhide"),
      SEPARATOR,
      quit,
    ],
  };

  const menus: MenuItemConstructorOptions[] = [
    {
      label: m.desktop_file({}, language),
      submenu: [
        item(m.desktop_close_window, "close"),
        ...(isMac ? [] : [SEPARATOR, quit]),
      ],
    },
    {
      label: m.desktop_edit({}, language),
      submenu: [
        item(m.desktop_undo, "undo"),
        item(m.desktop_redo, "redo"),
        SEPARATOR,
        item(m.desktop_cut, "cut"),
        item(m.desktop_copy, "copy"),
        item(m.desktop_paste, "paste"),
        item(m.desktop_paste_plain, "pasteAndMatchStyle"),
        item(m.desktop_select_all, "selectAll"),
      ],
    },
    {
      label: m.desktop_view({}, language),
      submenu: [
        item(m.desktop_reload, "reload"),
        item(m.desktop_dev_tools, "toggleDevTools"),
        SEPARATOR,
        item(m.desktop_zoom_reset, "resetZoom"),
        item(m.desktop_zoom_in, "zoomIn"),
        item(m.desktop_zoom_out, "zoomOut"),
        SEPARATOR,
        item(m.desktop_full_screen, "togglefullscreen"),
      ],
    },
    {
      label: m.desktop_window({}, language),
      role: "window",
      submenu: [
        item(m.desktop_minimize, "minimize"),
        item(m.desktop_zoom, "zoom"),
        ...(isMac ? [SEPARATOR, item(m.desktop_front, "front")] : []),
      ],
    },
  ];

  Menu.setApplicationMenu(
    Menu.buildFromTemplate(isMac ? [appMenu, ...menus] : menus)
  );
};
