const GMAIL = "mx.google.com";

const QUOTED = /"(?:[^"\\]|\\.)*"/gu;
const COMMENT = /\([^()]*\)/gu;
const UNCLOSED = /["()\\]/u;

const VERDICT = /^dmarc=pass\s+header\.from=(?<domain>\S+)$/iu;

/** `results` is the header on top of the message: the sender may have written those below it. */
export const isAuthenticated = (results: string, address: string) => {
  // WARNING: Gmail quotes addresses the sender chose, and one may hold a verdict: only what is outside them is Gmail's.
  const written = results.replaceAll(QUOTED, "_").replaceAll(COMMENT, " ");

  const [server = "", ...verdicts] = written
    .split(";")
    .map((each) => each.trim());

  if (server !== GMAIL || UNCLOSED.test(written)) {
    return false;
  }

  const given = verdicts.filter((each) => /\bdmarc\s*=/iu.test(each));
  const domain = VERDICT.exec(given.join(";"))?.groups?.domain;
  const from = address.slice(address.lastIndexOf("@") + 1).toLowerCase();

  return (
    domain !== undefined && `.${from}`.endsWith(`.${domain.toLowerCase()}`)
  );
};
