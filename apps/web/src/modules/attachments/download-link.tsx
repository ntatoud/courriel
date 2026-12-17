import { RiDownloadLine } from "@remixicon/react";

import { m } from "@courriel/i18n/messages";
import { buttonVariants } from "@courriel/ui/button";

export const DownloadLink = ({
  href,
  name,
}: {
  readonly href: string;
  readonly name: string;
}) => (
  <a
    aria-label={m.mail_attachment_download({ name })}
    className={buttonVariants({ size: "icon-sm", variant: "ghost" })}
    download={name}
    href={href}
  >
    <RiDownloadLine aria-hidden />
  </a>
);
