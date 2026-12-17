const NAMES = new Set(
  "aliceblue antiquewhite aqua aquamarine azure beige bisque black blanchedalmond blue blueviolet brown burlywood cadetblue chartreuse chocolate coral cornflowerblue cornsilk crimson cyan darkblue darkcyan darkgoldenrod darkgray darkgreen darkgrey darkkhaki darkmagenta darkolivegreen darkorange darkorchid darkred darksalmon darkseagreen darkslateblue darkslategray darkslategrey darkturquoise darkviolet deeppink deepskyblue dimgray dimgrey dodgerblue firebrick floralwhite forestgreen fuchsia gainsboro ghostwhite gold goldenrod gray green greenyellow grey honeydew hotpink indianred indigo ivory khaki lavender lavenderblush lawngreen lemonchiffon lightblue lightcoral lightcyan lightgoldenrodyellow lightgray lightgreen lightgrey lightpink lightsalmon lightseagreen lightskyblue lightslategray lightslategrey lightsteelblue lightyellow lime limegreen linen magenta maroon mediumaquamarine mediumblue mediumorchid mediumpurple mediumseagreen mediumslateblue mediumspringgreen mediumturquoise mediumvioletred midnightblue mintcream mistyrose moccasin navajowhite navy oldlace olive olivedrab orange orangered orchid palegoldenrod palegreen paleturquoise palevioletred papayawhip peachpuff peru pink plum powderblue purple rebeccapurple red rosybrown royalblue saddlebrown salmon sandybrown seagreen seashell sienna silver skyblue slateblue slategray slategrey snow springgreen steelblue tan teal thistle tomato turquoise violet wheat white whitesmoke yellow yellowgreen".split(
    " "
  )
);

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

  if (/^#[\da-f]{3}$/iu.test(color) || NAMES.has(color.toLowerCase())) {
    return color;
  }

  const digits = color
    .replaceAll(/[\u{10000}-\u{10FFFF}]/gu, "00")
    .slice(0, MAX_LENGTH)
    .replace(/^#/u, "")
    .replaceAll(/[^\da-f]/giu, "0");

  return `#${channelsOf(digits).join("")}`;
};
