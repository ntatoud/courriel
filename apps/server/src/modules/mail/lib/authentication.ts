const GMAIL = "mx.google.com";

const VERDICT =
  /;\s*dmarc=(?<result>\w+)\s*(?:\([^()]*\)\s*)?header\.from=(?<domain>[^\s;]+)/iu;

/** `results` is the header on top of the message: the sender may have written those below it. */
export const isAuthenticated = (results: string, address: string) => {
  const [server = ""] = results.split(";");

  // WARNING: Gmail quotes addresses the sender chose, and one may hold a verdict of its own: two of them prove nothing.
  if (server.trim() !== GMAIL || results.split(/dmarc\s*=/iu).length !== 2) {
    return false;
  }

  const { domain = "", result = "" } = VERDICT.exec(results)?.groups ?? {};
  const from = address.slice(address.lastIndexOf("@") + 1).toLowerCase();

  return (
    result.toLowerCase() === "pass" &&
    `.${from}`.endsWith(`.${domain.toLowerCase()}`)
  );
};
