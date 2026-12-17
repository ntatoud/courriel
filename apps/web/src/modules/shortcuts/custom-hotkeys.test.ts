import { describe, expect, it } from "vite-plus/test";

import { readCustomHotkeys } from "#/modules/shortcuts/custom-hotkeys.ts";

describe(readCustomHotkeys, () => {
  it.each([
    ["nothing", null],
    ["what is not JSON", "{mail"],
    ["a list", '["mail.archive"]'],
    ["a shortcut that is gone", '{"mail.gone":"Y"}'],
    ["a value that is no key", '{"mail.archive":5,"mail.star":"Nope+Nope"}'],
    ["a key another shortcut has", '{"mail.archive":"J"}'],
    ["the first key of another's sequence", '{"mail.archive":"G"}'],
    ["a fixed key", '{"mail.archive":"ArrowDown"}'],
    ["a letter that would send while typing", '{"compose.send":"S"}'],
    ["a key that deletes a word", '{"compose.send":"Control+Backspace"}'],
    ["a key that deletes forward", '{"compose.send":"Mod+Delete"}'],
    ["a key that moves by a word", '{"compose.send":"Control+ArrowLeft"}'],
    ["a key that moves to the end", '{"compose.send":"Control+Shift+End"}'],
    ["a key that scrolls", '{"compose.send":"Control+PageDown"}'],
    ["a key that makes a list", '{"compose.send":"Mod+Shift+9"}'],
    ["a key that makes plain text", '{"compose.send":"Mod+Alt+0"}'],
  ])("falls back to the defaults on %s", (_, kept) => {
    expect(readCustomHotkeys(kept)).toStrictEqual({});
  });

  it("keeps the keys it can use beside the ones it cannot", () => {
    expect(
      readCustomHotkeys(
        JSON.stringify({
          "mail.archive": "Y",
          "mail.next": "K",
          "mail.previous": "J",
          "mail.spam": null,
          "mail.star": 5,
          "mail.undo": "Y",
        })
      )
    ).toMatchObject({
      "mail.next": "K",
      "mail.previous": "J",
      "mail.spam": null,
    });
  });
});
