import { m } from "@courriel/i18n/messages";
import { Skeleton } from "@courriel/ui/skeleton";

import { api } from "#/lib/api.ts";
import { PageHeader } from "#/modules/app/page-header.tsx";
import { QueryStates } from "#/modules/app/query-states.tsx";
import { ColorSchemeSwitcher } from "#/modules/preferences/color-scheme-switcher.tsx";
import { LanguageSwitcher } from "#/modules/preferences/language-switcher.tsx";
import { InstallAppButton } from "#/modules/pwa/install-app-button.tsx";

export const HomePage = () => (
  <div className="flex flex-col gap-8">
    <PageHeader
      action={<InstallAppButton />}
      description={m.home_description()}
      title={m.home_title()}
    />
    <section className="flex flex-col gap-2">
      <h2 className="font-heading text-xl font-semibold">{m.home_server()}</h2>
      <QueryStates
        messages={{
          loadFailed: m.home_server_failed,
          loading: m.home_server_loading,
        }}
        options={api.health.queryOptions()}
        skeleton={<Skeleton aria-hidden="true" className="h-5 w-40" />}
      >
        {() => <p>{m.home_server_up()}</p>}
      </QueryStates>
    </section>
    <section className="flex flex-col items-start gap-4">
      <h2 className="font-heading text-xl font-semibold">
        {m.home_preferences()}
      </h2>
      <LanguageSwitcher />
      <ColorSchemeSwitcher />
    </section>
  </div>
);
