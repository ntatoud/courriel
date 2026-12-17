const MAX_LENGTH = 128;
const CHANNELS = 3;
const CHANNEL_LENGTH = 2;
const READ_LENGTH = 8;

const channelsOf = (digits: string) => {
  const length = Math.max(1, Math.ceil(digits.length / CHANNELS));
  const padded = digits.padEnd(length * CHANNELS, "0");

  const channels = Array.from({ length: CHANNELS }, (_, index) =>
    padded.slice(index * length, (index + 1) * length).slice(-READ_LENGTH)
  );

  const zeros = Math.min(
    ...channels.map((channel) => /^0*/u.exec(channel)?.[0].length ?? 0),
    Math.max(0, Math.min(length, READ_LENGTH) - CHANNEL_LENGTH)
  );

  return channels.map((channel) =>
    channel.slice(zeros, zeros + CHANNEL_LENGTH).padStart(CHANNEL_LENGTH, "0")
  );
};

/** The CSS color a browser reads in an attribute like `bgcolor`: any text is one, by the HTML rules for legacy colors. */
export const legacyColor = (value: string) => {
  const color = value.trim();

  if (color === "" || color.toLowerCase() === "transparent") {
    return null;
  }

  if (
    /^#[\da-f]{3}$/iu.test(color) ||
    (/^[a-z]+$/iu.test(color) && CSS.supports("color", color))
  ) {
    return color;
  }

  const digits = color
    .replaceAll(/[\u{10000}-\u{10FFFF}]/gu, "00")
    .slice(0, MAX_LENGTH)
    .replace(/^#/u, "")
    .replaceAll(/[^\da-f]/giu, "0");

  return `#${channelsOf(digits).join("")}`;
};
