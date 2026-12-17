export interface SignatureView {
  readonly descriptionId: string;
  readonly label: string;
  readonly onChange: (html: string) => void;
  readonly onRefuse: (reason: string) => void;
}

export const attributesOf = ({
  descriptionId,
  label,
}: Pick<SignatureView, "descriptionId" | "label">) => ({
  "aria-describedby": descriptionId,
  "aria-label": label,
  "aria-multiline": "true",
  class: "message-editor min-h-32 p-3 outline-none",
  role: "textbox",
});
