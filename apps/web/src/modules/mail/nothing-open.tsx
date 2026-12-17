import { RiMailOpenLine } from "@remixicon/react";

import { m } from "@courriel/i18n/messages";

import { EmptyState } from "#/modules/app/empty-state.tsx";

export const NothingOpen = () => (
  <EmptyState
    description={m.mail_nothing_open_description()}
    icon={<RiMailOpenLine aria-hidden />}
    title={m.mail_nothing_open_title()}
  />
);
