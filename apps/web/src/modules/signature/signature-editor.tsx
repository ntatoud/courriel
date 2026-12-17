import { useState } from "react";

import { m } from "@courriel/i18n/messages";
import {
  SegmentedControl,
  SegmentedControlItem,
} from "@courriel/ui/segmented-control";

import {
  keepSignature,
  openSignature,
  useReplacements,
} from "#/modules/compose/signature.ts";
import { FormattedView } from "#/modules/signature/formatted-view.tsx";
import { MarkdownView } from "#/modules/signature/markdown-view.tsx";
import { openMarkdown } from "#/modules/signature/signature-html.ts";
import type { OpenMarkdown } from "#/modules/signature/signature-html.ts";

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
  const [markdown, setMarkdown] = useState<OpenMarkdown | null>(null);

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
          setMarkdown(chosen === "markdown" ? openMarkdown(html) : null);
        }}
        value={markdown === null ? "formatted" : "markdown"}
      >
        <SegmentedControlItem value="formatted">
          {m.signature_view_formatted()}
        </SegmentedControlItem>
        <SegmentedControlItem value="markdown">
          {m.signature_view_markdown()}
        </SegmentedControlItem>
      </SegmentedControl>
      {markdown === null ? (
        <FormattedView {...view} html={html} />
      ) : (
        <MarkdownView {...view} markdown={markdown} />
      )}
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
