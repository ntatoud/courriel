/** The count on the icon of the installed app; a browser that shows none, or refuses, is left alone. */
export const badgeApp = async (count: number) => {
  try {
    await navigator.setAppBadge?.(count);
  } catch {
    return false;
  }

  return true;
};
