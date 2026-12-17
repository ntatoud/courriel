import { labelFolder, labelOf } from "@courriel/contracts/mail/folder";

/** Where `folder` is once the label `from` is named `to`, with those under it, or deleted when `to` is `null`. */
export const folderAfter = (
  folder: string,
  { from, to }: { readonly from: string; readonly to: string | null }
) => {
  const name = labelOf(folder);

  if (name === from) {
    return to === null ? "inbox" : labelFolder(to);
  }

  return to !== null && name?.startsWith(`${from}/`) === true
    ? labelFolder(`${to}${name.slice(from.length)}`)
    : folder;
};
