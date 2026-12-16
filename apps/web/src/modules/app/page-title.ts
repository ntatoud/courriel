import { m } from "@courriel/i18n/messages";

const SEPARATOR = " | ";

/**
 * The title of a page in the browser tab: the page, then the pages that lead
 * to it, then the app. `pageTitle("Users", "Admin")` is "Users | Admin |
 * Courriel". A blank segment, such as a name not read yet, is left out.
 */
export const pageTitle = (...segments: readonly (string | undefined)[]) =>
  [...segments, m.common_app_name()]
    .filter((segment) => segment !== undefined && segment.trim() !== "")
    .join(SEPARATOR);
