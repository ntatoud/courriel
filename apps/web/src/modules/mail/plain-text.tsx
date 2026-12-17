import { m } from "@courriel/i18n/messages";

const LINK = /(?<url>https?:\/\/[^\s<>"]+[^\s<>".,;:!?)\]])/u;

const QUOTE =
  /\n+(?:(?:On|Le) [^\n]{5,200}(?:wrote|a écrit)\s*:\s*\n|-{2,} ?(?:Original Message|Forwarded message|Message d'origine)[^\n]*\n|>)[\s\S]*$/u;

const Linked = ({ text }: { readonly text: string }) => {
  let start = 0;

  return text.split(LINK).map((piece) => {
    const key = start;
    start += piece.length;

    return LINK.test(piece) ? (
      <a
        className="text-primary underline underline-offset-4"
        href={piece}
        key={key}
        rel="noreferrer"
        target="_blank"
      >
        {piece}
      </a>
    ) : (
      piece
    );
  });
};

/** A message without HTML: its addresses open, and what it quotes is folded. */
export const PlainText = ({ text }: { readonly text: string }) => {
  const at = text.search(QUOTE);
  const own = (at > 0 ? text.slice(0, at) : text).trim();
  const quoted = at > 0 ? text.slice(at).trim() : "";

  return (
    <div className="text-sm leading-relaxed break-words whitespace-pre-wrap">
      <p>
        <Linked text={own} />
      </p>
      {quoted === "" ? null : (
        <details>
          <summary
            aria-label={m.mail_quote()}
            className="bg-muted text-muted-foreground hover:text-foreground my-2 inline-block cursor-pointer list-none rounded-sm px-2 text-xs select-none"
          >
            •••
          </summary>
          <p className="text-muted-foreground border-l-2 pl-3">
            <Linked text={quoted} />
          </p>
        </details>
      )}
    </div>
  );
};
