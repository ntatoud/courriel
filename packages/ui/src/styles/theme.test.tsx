import { describe, expect, it, onTestFinished } from "vite-plus/test";
import { cdp, page } from "vite-plus/test/browser";
import { render } from "vitest-browser-react";

import { ACCENTS } from "@courriel/brand/presets";

type ColorScheme = "light" | "dark";

async function emulateColorScheme(value: ColorScheme) {
  await cdp().send("Emulation.setEmulatedMedia", {
    features: [{ name: "prefers-color-scheme", value }],
  });
}

async function setup(
  choice: "system" | ColorScheme | null,
  system: ColorScheme
) {
  onTestFinished(async () => {
    delete document.documentElement.dataset["colorScheme"];
    await emulateColorScheme("light");
  });
  await emulateColorScheme(system);

  if (choice !== null) {
    document.documentElement.dataset["colorScheme"] = choice;
  }

  await render(
    <div data-testid="box" className="bg-background dark:border-2">
      Box
    </div>
  );
  const box = page.getByTestId("box").element();

  return {
    background: () => getComputedStyle(box).backgroundColor,
    isDarkVariant: () => getComputedStyle(box).borderTopWidth === "2px",
  };
}

const lightBackground = "oklch(0.985 0 0)";
const darkBackground = "oklch(0.145 0 0)";

describe("the theme, its choice", () => {
  it.each([
    {
      background: lightBackground,
      choice: "light",
      isDark: false,
      system: "dark",
    },
    {
      background: darkBackground,
      choice: "dark",
      isDark: true,
      system: "light",
    },
  ] as const)(
    "is $choice on a $system system",
    async ({ background, choice, isDark, system }) => {
      expect.hasAssertions();
      const box = await setup(choice, system);

      expect(box.background()).toBe(background);
      expect(box.isDarkVariant()).toBe(isDark);
    }
  );

  it.each([
    ["light", lightBackground, false],
    ["dark", darkBackground, true],
  ] as const)(
    "follows a %s system with `system`",
    async (system, background, isDark) => {
      expect.hasAssertions();
      const box = await setup("system", system);

      expect(box.background()).toBe(background);
      expect(box.isDarkVariant()).toBe(isDark);
    }
  );
});

describe("the theme, its system and its parts", () => {
  it.each([
    ["light", lightBackground],
    ["dark", darkBackground],
  ] as const)(
    "follows a %s system without a choice",
    async (system, background) => {
      expect.hasAssertions();
      const box = await setup(null, system);

      expect(box.background()).toBe(background);
    }
  );

  it("gives a part of the page its own scheme", async () => {
    expect.hasAssertions();
    await setup("light", "light");
    await render(
      <div data-color-scheme="dark">
        <div data-testid="part" className="bg-background">
          Part
        </div>
      </div>
    );

    expect(
      getComputedStyle(page.getByTestId("part").element()).backgroundColor
    ).toBe(darkBackground);
  });
});

const MIN_TEXT_CONTRAST = 4.5;

const linear = (channel: number) =>
  channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;

const pageBackground = () => getComputedStyle(document.body).backgroundColor;

function relativeLuminance(color: string) {
  const canvas = new OffscreenCanvas(1, 1).getContext("2d");

  if (canvas === null) {
    throw new Error("No 2d canvas to read a color from.");
  }

  for (const layer of [pageBackground(), color]) {
    canvas.fillStyle = layer;
    canvas.fillRect(0, 0, 1, 1);
  }

  const [red = 0, green = 0, blue = 0] = canvas.getImageData(0, 0, 1, 1).data;

  return (
    0.2126 * linear(red / 255) +
    0.7152 * linear(green / 255) +
    0.0722 * linear(blue / 255)
  );
}

function contrast(element: Element) {
  const { backgroundColor, color } = getComputedStyle(element);

  const [dark = 0, light = 0] = [
    relativeLuminance(backgroundColor),
    relativeLuminance(color),
  ].toSorted((one, other) => one - other);

  return (light + 0.05) / (dark + 0.05);
}

async function setAccent(accent: string, scheme: ColorScheme) {
  onTestFinished(() => {
    delete document.documentElement.dataset["accent"];
  });
  document.documentElement.dataset["accent"] = accent;
  await setup(scheme, scheme);
  await render(
    <>
      <div data-testid="action" className="bg-primary text-primary-foreground">
        Send
      </div>
      <div
        data-testid="hovered"
        className="bg-primary-hover text-primary-foreground"
      >
        Send
      </div>
      <div data-color-scheme={scheme}>
        <div data-testid="part" className="bg-primary">
          Part
        </div>
      </div>
      <div data-accent="neutral">
        <div data-testid="preview" className="bg-primary">
          Preview
        </div>
      </div>
    </>
  );

  return {
    action: page.getByTestId("action").element(),
    background: (id: string) =>
      getComputedStyle(page.getByTestId(id).element()).backgroundColor,
    hovered: page.getByTestId("hovered").element(),
  };
}

describe("the theme, its accents", () => {
  it.each(
    ACCENTS.flatMap((accent) => [
      [accent, "light"] as const,
      [accent, "dark"] as const,
    ])
  )("keeps the text on %s readable in %s", async (accent, scheme) => {
    expect.hasAssertions();
    const { action, hovered } = await setAccent(accent, scheme);

    expect(contrast(action)).toBeGreaterThanOrEqual(MIN_TEXT_CONTRAST);
    expect(contrast(hovered)).toBeGreaterThanOrEqual(MIN_TEXT_CONTRAST);
  });

  it.each(ACCENTS.filter((accent) => accent !== "neutral"))(
    "gives %s to a part with its own scheme, but not to the preview of another accent",
    async (accent) => {
      expect.hasAssertions();
      const { background } = await setAccent(accent, "light");

      expect(background("part")).toBe(background("action"));
      expect(background("preview")).not.toBe(background("action"));
    }
  );
});
