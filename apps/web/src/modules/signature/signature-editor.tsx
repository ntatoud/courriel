import { useState } from "react";

import { m } from "@courriel/i18n/messages";
import {
  SegmentedControl,
  SegmentedControlItem,
} from "@courriel/ui/segmented-control";

import { isHtmlSignature } from "#/modules/compose/html-signature.ts";
import {
  keepSignature,
  openSignature,
  useReplacements,
} from "#/modules/compose/signature.ts";
import { FormattedView } from "#/modules/signature/formatted-view.tsx";
import { HtmlPreview } from "#/modules/signature/html-preview.tsx";
import {
  formattedHtml,
  openHtml,
  openMarkdown,
} from "#/modules/signature/signature-html.ts";
import { SourceView } from "#/modules/signature/source-view.tsx";

const openIn = (view: string | null, html: string) => {
  if (view === "html") {
    return { opened: openHtml(html), view } as const;
  }

  return view === "markdown"
    ? ({ opened: openMarkdown(html), view } as const)
    : ({ content: formattedHtml(html), view: "formatted" } as const);
};

interface SignatureEditorProps {
  readonly account: string;
  readonly descriptionId: string;
  readonly label: string;
}

const OpenedEditor = ({
  account,
  descriptionId,
  label,
}: SignatureEditorProps) => {
  const [html, setHtml] = useState(() => openSignature(account).html);

  const [shown, setShown] = useState(() =>
    openIn(isHtmlSignature(html) ? "html" : "formatted", html)
  );

  const [refusal, setRefusal] = useState<string | null>(() =>
    openSignature(account).isKept ? null : m.signature_no_room()
  );

  const view = {
    descriptionId,
    label,
    onChange: (next: string) => {
      setHtml(next);
      setRefusal(keepSignature(account, next) ? null : m.signature_no_room());
    },
    onRefuse: setRefusal,
  };

  return (
    <>
      <SegmentedControl
        aria-label={m.signature_view()}
        onValueChange={(chosen) => {
          setShown(openIn(chosen, html));
        }}
        value={shown.view}
      >
        <SegmentedControlItem value="formatted">
          {m.signature_view_formatted()}
        </SegmentedControlItem>
        <SegmentedControlItem value="markdown">
          {m.signature_view_markdown()}
        </SegmentedControlItem>
        <SegmentedControlItem value="html">
          {m.signature_view_html()}
        </SegmentedControlItem>
      </SegmentedControl>
      {shown.view !== "html" && isHtmlSignature(html) ? (
        <p className="text-muted-foreground text-sm">
          {m.signature_html_lost()}
        </p>
      ) : null}
      {shown.view === "formatted" ? (
        <FormattedView {...view} html={shown.content} />
      ) : null}
      {shown.view === "markdown" ? (
        <SourceView
          {...view}
          key="markdown"
          opened={shown.opened}
          placeholder={m.signature_markdown_placeholder()}
        />
      ) : null}
      {shown.view === "html" ? (
        <SourceView
          {...view}
          key="html"
          opened={shown.opened}
          placeholder={m.signature_html_placeholder()}
        >
          <HtmlPreview html={html} />
        </SourceView>
      ) : null}
      {refusal === null ? null : (
        <p className="text-destructive text-sm" role="alert">
          {refusal}
        </p>
      )}
    </>
  );
};

/** It reads what is kept only when it opens: a signature replaced from outside opens it again, so it never writes the old one back. */
export const SignatureEditor = (props: SignatureEditorProps) => (
  <OpenedEditor {...props} key={useReplacements(props.account)} />
);
