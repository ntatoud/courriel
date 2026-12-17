import { RiMenuLine } from "@remixicon/react";

import { m } from "@courriel/i18n/messages";
import { Button } from "@courriel/ui/button";
import { useSidebar } from "@courriel/ui/sidebar";

export const FoldersButton = () => {
  const { setOpenMobile } = useSidebar();

  return (
    <Button
      aria-label={m.mail_folders_open()}
      className="lg:hidden"
      onClick={() => {
        setOpenMobile(true);
      }}
      size="icon"
      variant="ghost"
    >
      <RiMenuLine aria-hidden />
    </Button>
  );
};
