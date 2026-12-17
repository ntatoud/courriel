import { RiFileCopyLine } from "@remixicon/react";

import { m } from "@courriel/i18n/messages";
import { Button } from "@courriel/ui/button";
import { toast } from "@courriel/ui/toast";

const copy = async (address: string) => {
  try {
    await navigator.clipboard.writeText(address);
    toast.success(m.mail_address_copied());
  } catch {
    toast.error(m.mail_address_copy_failed());
  }
};

export const CopyAddressButton = ({
  address,
}: {
  readonly address: string;
}) => (
  <Button
    aria-label={m.mail_address_copy({ address })}
    onClick={() => {
      void copy(address);
    }}
    size="icon-xs"
    variant="ghost"
  >
    <RiFileCopyLine aria-hidden />
  </Button>
);
