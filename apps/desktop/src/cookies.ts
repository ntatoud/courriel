import { session } from "electron";

import { cookieChanges } from "#/set-cookies.ts";

export const pageCookies = (url: string) => ({
  read: async () => {
    const stored = await session.defaultSession.cookies.get({ url });

    return stored.map(({ name, value }) => `${name}=${value}`).join("; ");
  },
  store: async (headers: readonly string[]) => {
    const { cookies } = session.defaultSession;

    await Promise.all(
      cookieChanges(url, headers).map(async ({ details, name }) => {
        await (details === null
          ? cookies.remove(url, name)
          : cookies.set(details));
      })
    );
    await cookies.flushStore();
  },
});
