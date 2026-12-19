import { access } from "@/lib/auth";

// The choices as they stand in the log now, for the page to refresh itself with when someone comes back to it
// (two people reviewing at once see each other's choices instead of overwriting them unseen). Read-only.
export async function GET() {
  const a = await access();
  if ("error" in a) return Response.json({ error: a.error, signedOut: a.status === 401 }, { status: a.status });
  try {
    const { choices, places } = await a.store.readDecisions();
    return Response.json({ choices, places }, { headers: { "Cache-Control": "private, no-store" } });
  } catch (e) {
    return Response.json({ error: (e as Error).message }, { status: 502 });
  }
}
