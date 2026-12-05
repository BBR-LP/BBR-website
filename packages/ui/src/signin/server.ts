import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";
import { cookies } from "next/headers";

// Sign-in to the editing screen by emailed link, the same way the photo review page works (apps/review/lib/magic.ts),
// so Greg and Kristen never type a GitHub password (bre/shared/cms-journal/007).
//
// How it fits Keystatic: the editing screen talks to GitHub from the browser with whatever token sits in the
// `keystatic-gh-access-token` cookie. After the emailed link checks the person, the server puts the shared bbr-cms
// account's token (CMS_GITHUB_TOKEN: a fine-grained token limited to BBR-LP/BBR-website) in that cookie. Keystatic's
// own GitHub routes are wrapped so that "sign in", "refresh" and "log out" go through the emailed-link session.
//
// Off until CMS_GITHUB_TOKEN is set: without it every route falls through to Keystatic's GitHub sign-in, as before.

const SESSION_COOKIE = "cms_session";
const SESSION_SECONDS = 30 * 24 * 60 * 60; // once a month, like the photo page
const LINK_SECONDS = 15 * 60;
const TOKEN_COOKIE = "keystatic-gh-access-token"; // the name Keystatic's editing screen reads
const TOKEN_SECONDS = 8 * 60 * 60; // the browser asks for it again after this, and gets it while the session lasts

export const emailSignInOn = () => !!process.env.CMS_GITHUB_TOKEN;

const normalize = (e: string) => e.trim().toLowerCase();
const allowedEmails = () =>
  (process.env.CMS_ALLOWED_EMAILS ?? "").split(/[,\s]+/).map(normalize).filter((e) => e.includes("@"));

// Sealed (encrypted, tamper-proof) notes, so there is no database: the link and the session are both one of these.
const key = () => {
  const secret = process.env.KEYSTATIC_SECRET; // already a 32+ character server secret on every site
  if (!secret || secret.length < 32) throw new Error("KEYSTATIC_SECRET must be set (32+ characters)");
  return createHash("sha256").update(`cms-signin:${secret}`).digest();
};
const b64 = (b: Buffer) => b.toString("base64url");
function seal(value: object): string {
  const iv = randomBytes(12);
  const c = createCipheriv("aes-256-gcm", key(), iv);
  const body = Buffer.concat([c.update(JSON.stringify(value), "utf8"), c.final()]);
  return [b64(iv), b64(body), b64(c.getAuthTag())].join(".");
}
function unseal<T>(sealed: string | undefined | null): T | null {
  if (!sealed) return null;
  try {
    const [iv, body, tag] = sealed.split(".").map((p) => Buffer.from(p, "base64url"));
    const d = createDecipheriv("aes-256-gcm", key(), iv);
    d.setAuthTag(tag);
    return JSON.parse(Buffer.concat([d.update(body), d.final()]).toString("utf8")) as T;
  } catch {
    return null;
  }
}

type Note = { kind: "link" | "session"; email: string; exp: number };
const now = () => Math.floor(Date.now() / 1000);

// A note counts only while it is fresh and the address is still on the list (removing someone locks them out at once).
function readNote(sealed: string | undefined | null, kind: Note["kind"]): string | null {
  const n = unseal<Note>(sealed);
  return n && n.kind === kind && n.exp > now() && allowedEmails().includes(n.email) ? n.email : null;
}

const cookiesOf = (req: Request) =>
  Object.fromEntries(
    (req.headers.get("cookie") ?? "").split(/;\s*/).filter(Boolean).map((c) => {
      const i = c.indexOf("=");
      return [c.slice(0, i), decodeURIComponent(c.slice(i + 1))];
    }),
  );
// The address the person actually used (Next.js may rebuild req.url with another host name, e.g. localhost).
const siteOrigin = (req: Request) => {
  const u = new URL(req.url);
  const host = req.headers.get("host") ?? u.host;
  const proto = req.headers.get("x-forwarded-proto") ?? u.protocol.replace(":", "");
  return `${proto}://${host}`;
};
const secureFor = (req: Request) => siteOrigin(req).startsWith("https:");
const setCookie = (name: string, value: string, maxAge: number, req: Request, httpOnly = true) =>
  `${name}=${encodeURIComponent(value)}; Path=/; Max-Age=${maxAge}; SameSite=Lax${httpOnly ? "; HttpOnly" : ""}${secureFor(req) ? "; Secure" : ""}`;
const tokenCookie = (req: Request) => setCookie(TOKEN_COOKIE, process.env.CMS_GITHUB_TOKEN!, TOKEN_SECONDS, req, false);
const redirect = (req: Request, to: string, setCookies: string[] = []) => {
  const h = new Headers({ Location: new URL(to, siteOrigin(req)).toString(), "Cache-Control": "no-store" });
  for (const c of setCookies) h.append("Set-Cookie", c);
  return new Response(null, { status: 302, headers: h });
};

/** For the /edit page: the signed-in address, if any. */
export async function editorSession(): Promise<string | null> {
  return readNote((await cookies()).get(SESSION_COOKIE)?.value, "session");
}

// Best-effort limit of one email a minute per address (per server instance).
const lastSent = new Map<string, number>();
const throttled = (email: string) => {
  const t = Date.now();
  if ((lastSent.get(email) ?? 0) > t - 60_000) return true;
  lastSent.set(email, t);
  return false;
};

async function sendLink(email: string, link: string, siteName: string) {
  const apiKey = process.env.CMS_RESEND_API_KEY;
  const from = process.env.CMS_MAIL_FROM;
  if (!apiKey || !from) throw new Error("email sending is not set up (CMS_RESEND_API_KEY, CMS_MAIL_FROM)");
  const r = await fetch(`${process.env.RESEND_API_URL ?? "https://api.resend.com"}/emails`, {
    method: "POST",
    headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      from,
      to: [email],
      subject: `Your link to edit the ${siteName} site`,
      text: `Tap this link to open the editing screen for ${siteName}:\n\n${link}\n\nIt works for 15 minutes and keeps you signed in on this device for 30 days. If you did not ask for it, you can ignore this email.`,
    }),
    cache: "no-store",
  });
  if (!r.ok) throw new Error(`the email service refused it (${r.status}): ${(await r.text()).slice(0, 200)}`);
}

const page = (title: string, body: string, status = 200) =>
  new Response(
    `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>${title}</title><body style="font-family:system-ui,sans-serif;max-width:32rem;margin:4rem auto;padding:0 1rem;line-height:1.5"><h1 style="font-size:1.4rem">${title}</h1>${body}</body>`,
    { status, headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" } },
  );

/** Route handlers for app/api/cms/[action]/route.ts: request (POST), verify (GET), signout (GET). */
export function cmsSignInRoutes({ siteName }: { siteName: string }) {
  const off = () => new Response("not switched on", { status: 404 });
  return {
    async POST(req: Request) {
      if (!emailSignInOn()) return off();
      if (!new URL(req.url).pathname.endsWith("/request")) return new Response("not found", { status: 404 });
      // Only this site's own page may ask (compared with the Host header: Next.js may rebuild req.url with another name).
      const origin = req.headers.get("origin");
      if (!origin || new URL(origin).host !== req.headers.get("host")) return new Response("forbidden", { status: 403 });
      const b = await req.json().catch(() => null);
      const email = typeof b?.email === "string" ? normalize(b.email).slice(0, 200) : "";
      // Same answer whether or not the address is on the list, so the page never tells a stranger who is.
      if (allowedEmails().includes(email) && !throttled(email)) {
        const link = new URL(`/api/cms/verify?t=${seal({ kind: "link", email, exp: now() + LINK_SECONDS } satisfies Note)}`, siteOrigin(req));
        try {
          await sendLink(email, link.toString(), siteName);
        } catch (e) {
          console.error("editing sign-in email failed:", (e as Error).message);
        }
      }
      return Response.json({ ok: true });
    },
    async GET(req: Request) {
      if (!emailSignInOn()) return off();
      const url = new URL(req.url);
      if (url.pathname.endsWith("/verify")) {
        const email = readNote(url.searchParams.get("t"), "link");
        if (!email) return page("Editing sign-in", `<p>That link has run out. Links work for 15 minutes.</p><p><a href="/edit">Get a new link</a></p>`, 400);
        const session = seal({ kind: "session", email, exp: now() + SESSION_SECONDS } satisfies Note);
        return redirect(req, "/keystatic", [setCookie(SESSION_COOKIE, session, SESSION_SECONDS, req), tokenCookie(req)]);
      }
      if (url.pathname.endsWith("/signout")) return redirect(req, "/edit", signOutCookies(req));
      return new Response("not found", { status: 404 });
    },
  };
}

const signOutCookies = (req: Request) => [
  setCookie(SESSION_COOKIE, "", 0, req),
  setCookie(TOKEN_COOKIE, "", 0, req, false),
  setCookie("keystatic-gh-refresh-token", "", 0, req),
];

type Handler = (req: Request) => Promise<Response> | Response;

/**
 * Wraps Keystatic's /api/keystatic route. With email sign-in on, three of its GitHub routes change:
 * - login: to the /edit page (unless ?github=1, kept so turph can still sign in with his own GitHub account); a person
 *   already signed in only gets here when GitHub refused the shared token, so they see a plain message, not a loop;
 * - refresh-token: a person with an emailed-link session gets the token cookie again;
 * - logout: clears the cookies without revoking anything (the shared token must keep working for the others).
 * A real GitHub sign-in (it carries Keystatic's own refresh cookie) keeps Keystatic's behaviour.
 */
export function withEmailSignIn(h: { GET: Handler; POST: Handler }) {
  const wrap = (inner: Handler): Handler => async (req) => {
    if (!emailSignInOn()) return inner(req);
    const url = new URL(req.url);
    const route = url.pathname.replace(/^\/api\/keystatic\//, "");
    const c = cookiesOf(req);
    const viaGitHub = !!c["keystatic-gh-refresh-token"];
    const session = readNote(c[SESSION_COOKIE], "session");
    if (route === "github/login" && url.searchParams.get("github") !== "1") {
      if (!session) return redirect(req, "/edit");
      // Signed in, yet the editing screen was sent here: that only happens when GitHub refused the shared token
      // (expired or withdrawn). Say so plainly instead of bouncing back to the editing screen in a loop.
      console.error("editing sign-in: GitHub refused CMS_GITHUB_TOKEN (expired or withdrawn?)");
      return page("The editing screen can't connect", "<p>Your sign-in worked, but the site's connection to its editing service has run out. Nothing you did caused this, and nothing is lost.</p><p>Please tell turph: \"the editing screen can't connect.\"</p>", 503);
    }
    if (route === "github/refresh-token" && !viaGitHub) {
      if (!session) return new Response("Authorization failed", { status: 401 });
      const hdr = new Headers({ "Cache-Control": "no-store" });
      hdr.append("Set-Cookie", tokenCookie(req));
      return new Response("", { status: 200, headers: hdr });
    }
    if (route === "github/logout" && !viaGitHub) return redirect(req, "/edit", signOutCookies(req));
    return inner(req);
  };
  return { GET: wrap(h.GET), POST: wrap(h.POST) };
}
