import { Deferred, Effect } from "effect";
import { describe, expect, it } from "vite-plus/test";
import { page, userEvent } from "vite-plus/test/browser";

import { AGENT_QUESTION_EVENT } from "@courriel/contracts/agents";
import type { AgentAnswer, AgentQuestion } from "@courriel/contracts/agents";
import type { SignatureSource } from "@courriel/contracts/signature";

import {
  MAILBOX,
  me,
  renderMail,
  renderSettings,
  stubMail,
} from "#/lib/test-mail.tsx";
import { fillStorage } from "#/lib/test-utils.tsx";
import {
  keepSignature,
  keptSignature,
  openSignature,
} from "#/modules/compose/signature.ts";

const PATIENCE_MS = 10_000;

const askPage = async (
  ask: (typeof AgentQuestion.Type)["ask"],
  {
    account = me.address,
    until = Date.now() + PATIENCE_MS,
  }: { readonly account?: string; readonly until?: number } = {}
) => {
  const answered = Effect.runSync(
    Deferred.make<typeof AgentAnswer.Type | null>()
  );

  const reply = (answer: typeof AgentAnswer.Type | null) => {
    Effect.runSync(Deferred.succeed(answered, answer));
  };

  const asked = new CustomEvent(AGENT_QUESTION_EVENT, {
    cancelable: true,
    detail: { question: { account, ask, until }, reply },
  });

  if (globalThis.dispatchEvent(asked)) {
    reply(null);
  }

  return await Effect.runPromise(Deferred.await(answered));
};

const read = async () => {
  const answer = await askPage({ _tag: "Read" });

  return answer?._tag === "Signature" && "markdown" in answer
    ? answer.markdown
    : null;
};

const check = async (source: typeof SignatureSource.Type) => {
  const answer = await askPage({ _tag: "Check", ...source });

  if (answer?._tag !== "Proposal") {
    throw new Error(JSON.stringify(answer));
  }

  return answer;
};

const propose = async (markdown: string) => await check({ markdown });

const set = async (markdown: string) =>
  await askPage({ ...(await propose(markdown)), _tag: "Keep" });

const LOGO = "data:image/png;base64,AAEC";
const PHOTO = "https://example.com/photo.png?size=2&v=1";

const SIGNATURE = [
  "<h2>Ada <em>Lovelace</em></h2>",
  "<p><strong>Engines</strong>, <s>old</s> <u>new</u><br>two</p><p></p>",
  "<ul><li><p>London</p></li></ul><ol><li><p>One</p></li></ol>",
  "<blockquote><p>Said</p></blockquote><hr>",
  `<p><a target="_blank" rel="noopener noreferrer nofollow" href="https://example.com"><img alt="Logo" src="${LOGO}" width="120"></a></p>`,
  `<p><img alt="Photo" src="${PHOTO.replace("&", "&amp;")}"></p>`,
].join("");

const editor = page.getByRole("textbox", { name: "Signature" });

const openSettings = async (signature: string) => {
  await stubMail();
  keepSignature(me.address, signature);
  await renderSettings("writing");
  await expect.element(editor).toBeVisible();
};

describe("the signature, for an agent", () => {
  it("is the same once set to what was read, with its formats, links and images", async () => {
    await openSettings(SIGNATURE);

    const markdown = await read();
    const { html } = await propose(markdown ?? "");

    expect(markdown).toContain("![Logo](image-1){width=120}");
    expect(html).toBe(SIGNATURE);
  });

  it("is told to the User with the whole address of each link", async () => {
    await openSettings(SIGNATURE);

    const { text } = await propose(
      "**Ada** [example.com](https://example.com/A?b=c)\n[https://bank.example](http://bank.example/) [Bаnk](https://bаnk.example)\n\n![Logo](image-1)"
    );

    expect(text.split("\n")).toStrictEqual([
      "Ada example.com <https://example.com/A?b=c>",
      "https://bank.example <http://bank.example/> Bаnk <https://xn--bnk-6cd.example/>",
      "[image: Logo]",
    ]);
  });

  it("keeps the layout of one in HTML, its images by name, and tells all its words to the User", async () => {
    await openSettings(SIGNATURE);

    const proposal = await check({
      html: `<table><tr>
        <td style="color:#f00;position:fixed"><img src="image-1" alt="Logo" width="80"></td>
        <td><a href="https://example.com/A" onclick="x()">Ada</a><script>x()</script><!-- x --><br>
          <span style="display:none">and Eve</span></td>
      </tr></table>`,
    });

    expect(proposal.text.split("\n")).toStrictEqual([
      "[image: Logo] Ada <https://example.com/A>",
      "and Eve",
    ]);
    expect(proposal.html).not.toMatch(/script|onclick|position|display|<!--/u);

    const kept = await askPage({ ...proposal, _tag: "Keep" });
    const html = kept?._tag === "Signature" && "html" in kept ? kept.html : "";

    expect(html).toContain(
      '<td style="color: rgb(255, 0, 0);"><img src="image-1"'
    );
    await expect(check({ html })).resolves.toMatchObject({
      before: proposal.html,
      html: proposal.html,
    });
    await expect
      .element(page.getByRole("radio", { name: "HTML" }))
      .toBeChecked();

    await set("![Logo](image-1){width=80}");
    expect(keptSignature(me.address)).toBe(
      `<p><img alt="Logo" src="${LOGO}" width="80"></p>`
    );
  });

  it.each([
    ["<img src='https://evil.example/x.png'>", "ImageNew"],
    ["<img src='image-9'>", "ImageUnknown"],
  ])("takes no other image in HTML: %s", async (html, reason) => {
    await openSettings(SIGNATURE);

    await expect(askPage({ _tag: "Check", html })).resolves.toStrictEqual({
      _tag: "SignatureRefused",
      reason,
    });
  });

  it.each([
    ["an image at an address", "![x](https://evil.example/x.png)", "ImageNew"],
    ["an image inside", "![x](data:image/png;base64,AAED)", "ImageNew"],
    ["an image in a link", "[![x](https://e.x/y)](https://e.x)", "ImageNew"],
    ["an image without a secure address", "![x](http://e.x/y)", "ImageNew"],
    ["a name no image has", "![x](image-2)", "ImageUnknown"],
    ["too many words", "a".repeat(500_001), "TooLarge"],
    ["too much once written", "a\n\n".repeat(100_000), "TooLarge"],
  ])("takes no %s", async (_what, markdown, reason) => {
    await openSettings(SIGNATURE);

    await expect(askPage({ _tag: "Check", markdown })).resolves.toStrictEqual({
      _tag: "SignatureRefused",
      reason,
    });
    expect(keptSignature(me.address)).toBe(SIGNATURE);
  });

  it("is neither read nor kept for an account not connected, nor once the app stopped waiting", async () => {
    await openSettings("<p>Ada</p>");
    const keep = { _tag: "Keep", before: "", html: "<p>Eve</p>" } as const;

    await expect(
      askPage(keep, { account: "eve@example.com" })
    ).resolves.toStrictEqual({
      _tag: "SignatureRefused",
      reason: "AccountUnknown",
    });
    await expect(
      askPage({ ...keep, before: "<p>Ada</p>" }, { until: 0 })
    ).resolves.toBeNull();

    expect(keptSignature("eve@example.com")).toBe("");
    expect(keptSignature(me.address)).toBe("<p>Ada</p>");
  });

  it("shows in Settings at once, which does not write the old one over it", async () => {
    await openSettings("<p>Ada</p>");

    await expect(set("**Countess**")).resolves.toStrictEqual({
      _tag: "Signature",
      markdown: "**Countess**",
    });
    await expect.element(editor).toHaveTextContent("Countess");

    await userEvent.click(editor);
    await userEvent.keyboard("{Control>}{End}{/Control}!");
    await expect
      .poll(() => keptSignature(me.address))
      .toBe("<p><strong>Countess!</strong></p>");

    await set("");
    await expect.element(editor).toHaveTextContent("");
    expect(keptSignature(me.address)).toBe("");
  });

  it("is not changed when the User changed it since it was shown", async () => {
    await openSettings("<p>Ada</p>");
    const proposal = await propose("Eve");
    await userEvent.fill(editor, "Countess");

    await expect(askPage({ ...proposal, _tag: "Keep" })).resolves.toStrictEqual(
      {
        _tag: "SignatureRefused",
        reason: "SignatureChanged",
      }
    );
    expect(keptSignature(me.address)).toBe("<p>Countess</p>");
  });

  it("is not left for Settings to show when this device has no room for it", async () => {
    await openSettings("<p>Ada</p>");
    const proposal = await propose("a".repeat(150_000));

    fillStorage();

    await expect(askPage({ ...proposal, _tag: "Keep" })).resolves.toStrictEqual(
      { _tag: "SignatureRefused", reason: "NoRoom" }
    );
    expect(openSignature(me.address)).toStrictEqual({
      html: "<p>Ada</p>",
      isKept: true,
    });
  });

  it("leaves the words of the User this device had no room for, typed before it is proposed or after", async () => {
    await openSettings("<p>Ada</p>");
    const proposal = await propose("Eve");
    fillStorage();
    keepSignature(me.address, "<p>Countess of Lovelace</p>");
    const full = { _tag: "SignatureRefused", reason: "NoRoom" };

    await expect(askPage({ ...proposal, _tag: "Keep" })).resolves.toStrictEqual(
      full
    );
    await expect(
      askPage({ _tag: "Check", markdown: "Eve" })
    ).resolves.toStrictEqual(full);
    expect(openSignature(me.address).html).toBe("<p>Countess of Lovelace</p>");

    keepSignature(me.address, "");
  });

  it("stays in the message being written, and starts the next one", async () => {
    const sent = await stubMail();
    keepSignature(me.address, "<p>Ada</p>");
    await renderMail(`${MAILBOX}/inbox`);
    await expect
      .element(page.getByRole("link", { name: /Invoice/u }))
      .toBeVisible();
    const body = page.getByRole("textbox", { name: "Message" });

    await userEvent.keyboard("c");
    await expect.element(body).toHaveTextContent("Ada");
    await set("Countess");
    await expect.element(body).toHaveTextContent("Ada");

    await userEvent.click(body);
    await userEvent.keyboard("x{Backspace}{Escape}");
    await expect.element(body).not.toBeInTheDocument();
    expect(sent).toStrictEqual([]);

    await userEvent.keyboard("c");
    await expect.element(body).toHaveTextContent("Countess");
  });
});
