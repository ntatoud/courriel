import type { testApp } from "#/test/harness.ts";

export const MAIL = "http://localhost/api/mail";

/** The cookie that keeps `email` connected, once Gmail took its password. */
export const connectedCookie = async (
  handler: ReturnType<typeof testApp>,
  email: string,
  appPassword: string
) => {
  const response = await handler(
    new Request(`${MAIL}/accounts`, {
      body: JSON.stringify({ appPassword, email }),
      headers: { "content-type": "application/json" },
      method: "POST",
    })
  );

  return response.headers.getSetCookie()[0]?.split(";")[0] ?? "";
};
