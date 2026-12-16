import { RiSignpostLine } from "@remixicon/react";

import { m } from "@courriel/i18n/messages";

import { AppLayout } from "#/modules/app/app-layout.tsx";
import { DeadEnd } from "#/modules/app/dead-end.tsx";

/** In place of a page no route matches: the 404 page. */
export const NotFoundPage = () => (
  <AppLayout>
    <DeadEnd
      back={m.app_not_found_back()}
      description={m.app_not_found_description()}
      icon={<RiSignpostLine aria-hidden />}
      title={m.app_not_found_title()}
    />
  </AppLayout>
);
