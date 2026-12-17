import { useState } from "react";

import { m } from "@courriel/i18n/messages";
import {
  SegmentedControl,
  SegmentedControlItem,
} from "@courriel/ui/segmented-control";

import { keepSignature, openSignature } from "#/modules/compose/signature.ts";
import { FormattedView } from "#/modules/signature/formatted-view.tsx";
import { MarkdownView } from "#/modules/signature/markdown-view.tsx";
import { openMarkdown } from "#/modules/signature/signature-html.ts";
import type { OpenMarkdown } from "#/modules/signature/signature-html.ts";

export const SignatureEditor = ({
  account,
  descriptionId,
  label,
}: {
  readonly account: string;
  readonly descriptionId: string;
  readonly label: string;
}) => {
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
