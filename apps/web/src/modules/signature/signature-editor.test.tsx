import { describe, expect, it, onTestFinished } from "vite-plus/test";
import { page, userEvent } from "vite-plus/test/browser";

import { me, renderSettings, stubMail } from "#/lib/test-mail.tsx";
import { keptSignature } from "#/modules/compose/signature.ts";
import { openMarkdown } from "#/modules/signature/signature-html.ts";

const editor = page.getByRole("textbox", { name: "Signature" });
const width = page.getByRole("slider", { name: "Width" });

const button = (name: string) =>
  page.getByRole("button", { exact: true, name });

const viewOf = (name: string) => page.getByRole("radio", { name });

const shown = () =>
  new DOMParser().parseFromString(keptSignature(me.address), "text/html").body;

const widths = () =>
  [...shown().querySelectorAll("img")].map(({ width: pixels }) => pixels);

const openSettings = async () => {
  await stubMail();
  await renderSettings("writing");
  await expect.element(editor).toBeVisible();
};

const fileOf = async (canvas: OffscreenCanvas) =>
  new File([await canvas.convertToBlob()], "logo.png", { type: "image/png" });

const drawing = async (side: number) => {
  const canvas = new OffscreenCanvas(side, side / 2);
  canvas.getContext("2d")?.fillRect(0, 0, side, side / 2);

  return await fileOf(canvas);
};

const noisyImage = async () => {
  const side = 128;
  const tiles = 12;
  const canvas = new OffscreenCanvas(side, side * tiles);
  const context = canvas.getContext("2d");

  for (let tile = 0; tile < tiles; tile += 1) {
    const pixels = new ImageData(side, side);
    crypto.getRandomValues(pixels.data);
    context?.putImageData(pixels, 0, tile * side);
  }

  return await fileOf(canvas);
};

const choose = async (...files: File[]) => {
  const chooser = document.querySelector<HTMLInputElement>(
    'input[accept^="image/png"]'
  );

  await userEvent.upload(page.elementLocator(chooser ?? document.body), files);
};

const holding = (...files: File[]) => {
  const held = new DataTransfer();

  for (const file of files) {
    held.items.add(file);
  }

  return held;
};

const paste = (clipboardData: DataTransfer) => {
  editor.element().dispatchEvent(
    new ClipboardEvent("paste", {
      bubbles: true,
      cancelable: true,
      clipboardData,
    })
  );
};

const drop = (dataTransfer: DataTransfer) => {
  const { left, top } = editor.element().getBoundingClientRect();

  editor.element().dispatchEvent(
    new DragEvent("drop", {
      bubbles: true,
      cancelable: true,
      clientX: left + 20,
      clientY: top + 20,
      dataTransfer,
    })
  );
};

describe("the signature editor", () => {
  it("formats the Markdown typed in it", async () => {
    await openSettings();
    await userEvent.click(editor);
    await userEvent.keyboard(
      "# Ada{Enter}**Analytical** Engines{Enter}- London{Enter}{Enter}[[Site](https://example.com) "
    );

    await expect
      .poll(() => shown().querySelector("h1")?.textContent)
      .toBe("Ada");
    expect(shown().querySelector("strong")?.textContent).toBe("Analytical");
    expect(shown().querySelector("li")?.textContent).toBe("London");
    expect(shown().querySelector("a")?.getAttribute("href")).toBe(
      "https://example.com"
    );
  });

  it("takes an image chosen, pasted or dropped, no wider than a mail shows", async () => {
    await openSettings();
    await choose(await drawing(900));
    await expect.poll(widths).toStrictEqual([600]);

    await userEvent.click(button("Remove the image"));
    await expect.poll(widths).toStrictEqual([]);
    expect(keptSignature(me.address)).toBe("");

    paste(holding(await drawing(200)));
    await expect.poll(widths).toStrictEqual([200]);

    drop(holding(await drawing(100)));
    await expect.poll(widths).toHaveLength(2);
  });

  it("resizes, describes, links and unlinks an image from the keyboard, and keeps each change", async () => {
    await openSettings();
    await userEvent.click(editor);
    await userEvent.keyboard("Ada ");
    await choose(await drawing(200));
    await expect.poll(widths).toStrictEqual([200]);
    await userEvent.keyboard("{ArrowLeft}");
    await userEvent.tab();
    await expect.element(width).toHaveFocus();
    await userEvent.keyboard("{ArrowRight}");
    await expect.poll(widths).toStrictEqual([210]);
    await userEvent.tab();
    await userEvent.keyboard("Logo");
    await expect
      .element(editor.getByRole("img", { name: "Logo" }))
      .toBeVisible();

    await button("Link").click();
    await userEvent.keyboard("not an address{Enter}");
    await expect
      .element(
        page.getByRole("status").filter({ hasText: "Write the address" })
      )
      .toBeInTheDocument();
    await userEvent.fill(
      page.getByRole("textbox", { name: "Address" }),
      "example.com"
    );
    await userEvent.keyboard("{Enter}");
    await expect
      .poll(() => shown().querySelector("a:has(img)")?.getAttribute("href"))
      .toBe("https://example.com");

    await button("Link").click();
    await button("Remove the link").click();
    await expect.poll(() => shown().querySelector("a")).toBeNull();
    expect(shown().textContent).toBe("Ada ");
    expect(shown().querySelector("img")).toMatchObject({
      alt: "Logo",
      width: 210,
    });
  });

  it("refuses a file that is not an image it holds, or one too large, and stays as it was", async () => {
    await openSettings();
    await userEvent.fill(editor, "Ada");
    await expect.poll(() => keptSignature(me.address)).toBe("<p>Ada</p>");

    drop(holding(new File(["<svg/>"], "logo.svg", { type: "image/svg+xml" })));
    await expect
      .element(page.getByRole("alert"))
      .toHaveTextContent(
        "A signature holds PNG, JPEG, GIF and WebP images. This file was not added."
      );

    await choose(await noisyImage());
    await expect
      .element(page.getByRole("alert"))
      .toHaveTextContent(
        "A signature holds up to 500 KB, images included. This does not fit, so nothing was added."
      );
    await expect.element(editor).toHaveTextContent("Ada");
    await expect.poll(widths).toStrictEqual([]);
    expect(keptSignature(me.address)).toBe("<p>Ada</p>");
  });

  it("writes the same signature in Markdown, its images by name", async () => {
    await openSettings();
    await userEvent.click(editor);
    await userEvent.keyboard("**Ada** ");
    await choose(await drawing(200));
    await expect.poll(widths).toStrictEqual([200]);
    const formatted = keptSignature(me.address);

    await viewOf("Markdown").click();
    await expect
      .element(editor)
      .toHaveTextContent("**Ada** ![](image-1){width=200}");

    await userEvent.click(editor);
    await userEvent.keyboard("{Control>}{End}{/Control}{Enter}{Enter}<b>x</b>");
    await viewOf("Formatted").click();

    await expect.element(editor).toHaveTextContent("Ada <b>x</b>");
    expect(keptSignature(me.address)).toBe(
      `${formatted}<p>&lt;b&gt;x&lt;/b&gt;</p>`
    );
  });

  it("keeps the layout of a signature in HTML, until it is written on as formatted", async () => {
    await openSettings();
    await viewOf("HTML").click();
    await choose(await drawing(200));
    await userEvent.click(editor);
    await userEvent.keyboard("{Control>}{End}{/Control}");
    const pasted = new DataTransfer();
    pasted.setData(
      "text/plain",
      '<table><tr><td style="color:red" onclick="x()">Ada</td><td>Engines</td></tr></table>'
    );
    paste(pasted);

    const preview = page.getByRole("region", { name: "Preview" });
    await expect
      .element(preview.getByRole("cell", { name: "Engines" }))
      .toBeVisible();
    await expect.poll(widths).toStrictEqual([200]);
    const kept = keptSignature(me.address);
    expect(kept).toContain('<td style="color: red;">Ada</td>');

    await viewOf("Formatted").click();
    await expect
      .element(page.getByText("it loses its layout", { exact: false }))
      .toBeVisible();
    expect(keptSignature(me.address)).toBe(kept);

    await viewOf("HTML").click();
    await expect
      .poll(() => editor.element().textContent)
      .toContain('src="image-1"');

    await viewOf("Formatted").click();
    await userEvent.click(editor);
    await userEvent.keyboard("{Control>}{End}{/Control}!");
    await expect.poll(() => shown().querySelector("table")).toBeNull();
    expect(shown().textContent).toMatch(/Ada\s*Engines/u);
  });

  it("keeps the words and lines of a signature from before it had formats", async () => {
    localStorage.setItem(
      `signature:${me.address}`,
      "# Ada *L*\n\n- 1. London\n  **x**"
    );
    onTestFinished(() => {
      localStorage.clear();
    });
    await openSettings();

    expect(
      [...editor.element().children].map((line) =>
        line.textContent?.replaceAll("\u00A0", " ")
      )
    ).toStrictEqual(["# Ada *L*", "", "- 1. London", "  **x**"]);

    await viewOf("Markdown").click();
    await viewOf("Formatted").click();

    await expect
      .element(editor)
      .toHaveTextContent("# Ada *L*- 1. London **x**");
    expect(editor.element().querySelector("h1, li, em, strong")).toBeNull();
  });
});

const LOGO = "data:image/png;base64,AAEC";

describe("a signature in Markdown", () => {
  it.each([
    [
      "<h2>Ada <em>Lovelace</em></h2><p><strong>Engines</strong>, <s>old</s> <u>new</u></p>",
      "## Ada *Lovelace*\n\n**Engines**, ~~old~~ <u>new</u>",
    ],
    [
      "<ul><li><p>London</p></li><li><p>Paris</p></li></ul><ol><li><p>One</p></li></ol>",
      "- London\n- Paris\n\n1. One",
    ],
    [
      "<blockquote><p>Said</p></blockquote><hr><p>One<br>two</p><p></p><p>three</p>",
      "> Said\n\n---\n\nOne\ntwo\n\n&nbsp;\n\nthree",
    ],
    [
      `<p><a target="_blank" rel="noopener noreferrer nofollow" href="https://example.com"><img alt="Logo" src="${LOGO}" width="120"></a></p>`,
      "[![Logo](image-1){width=120}](https://example.com)",
    ],
    [
      "<p>*a* _b_ `c` [d](e) &lt;b&gt;x&lt;/b&gt;</p>",
      String.raw`\*a\* \_b\_ \`c\` \[d\](e) &lt;b&gt;x&lt;/b&gt;`,
    ],
  ])("comes back whole: %s", (html, source) => {
    const markdown = openMarkdown(html);

    expect(markdown.source).toBe(source);
    expect(markdown.toHtml(markdown.source)).toBe(html);
  });
});
