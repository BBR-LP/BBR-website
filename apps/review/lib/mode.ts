// Which way the review page stores choices. "local" writes to a folder on this machine with NO sign-in, so it must
// never run on the live site: on Vercel (which always sets VERCEL) it is refused even if REVIEW_MODE=local is set there
// by mistake. Kept free of imports so tools/test-contract.mjs can test it on its own.
export type Mode = "local" | "github";

export function localAllowed(env: Record<string, string | undefined>): boolean {
  return env.REVIEW_MODE === "local" && !!env.REVIEW_DATA_DIR && !env.VERCEL && !env.VERCEL_ENV;
}

// Names are typed by hand on the page and end up in log lines and commit messages: one line, no control characters.
export function cleanWho(value: unknown): string {
  if (typeof value !== "string") return "";
  return value.replace(/[\u0000-\u001f\u007f-\u009f\u2028\u2029]/g, " ").replace(/\s+/g, " ").trim().slice(0, 40);
}
