const INVISIBLE = /[\p{DI}\uFFF9-\uFFFB]/gu;

const CONTROL_OR_SPACE = /[\p{Cc}\s]+/gu;

/** `text` without the characters no reader sees, which may hide words from the User. */
export const visible = (text: string) => text.replaceAll(INVISIBLE, "");

export const cut = (text: string, length: number) =>
  text.length > length ? `${text.slice(0, length)}…` : text;

export const oneLine = (text: string, length: number) =>
  cut(visible(text).replaceAll(CONTROL_OR_SPACE, " ").trim(), length);
