import { Duration, Option } from "effect";
import * as Cookies from "effect/http/Cookies";
import type { CookiesSetDetails } from "electron";

const MS_PER_SECOND = 1000;

const SAME_SITE = {
  lax: "lax",
  none: "no_restriction",
  strict: "strict",
} as const;

type CookieOptions = NonNullable<Cookies.Cookie["options"]>;

const lifetimeOf = ({ maxAge }: CookieOptions) =>
  Option.map(Option.fromUndefinedOr(maxAge), (age) =>
    Duration.toSeconds(Duration.fromInputUnsafe(age))
  );

const flagsOf = ({
  httpOnly = false,
  path = "/",
  sameSite = "lax",
  secure = false,
}: CookieOptions) => ({
  httpOnly,
  path,
  sameSite: SAME_SITE[sameSite],
  secure,
});

/** What the `Set-Cookie` headers of an answer of `url` ask of Electron's cookie store: no `details` is a removal. */
export const cookieChanges = (url: string, headers: readonly string[]) =>
  Cookies.fromSetCookie(headers).cookies.map(
    ({ name, options = {}, valueEncoded }) => {
      const lifetime = Option.getOrUndefined(lifetimeOf(options));

      if (lifetime !== undefined && lifetime <= 0) {
        return { details: null, name };
      }

      const details: CookiesSetDetails = {
        ...flagsOf(options),
        name,
        url,
        value: valueEncoded,
      };

      if (lifetime !== undefined) {
        details.expirationDate = Date.now() / MS_PER_SECOND + lifetime;
      }

      return { details, name };
    }
  );
