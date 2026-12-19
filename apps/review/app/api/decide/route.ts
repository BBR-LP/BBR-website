import { access, sameOrigin } from "@/lib/auth";
import { cleanWho } from "@/lib/mode";
import { siteIds } from "@/lib/tenant";
import { ACTIONS, CAROUSEL_LIMIT, SLOTS, bannerCandidates, carouselCandidates, type Decision, type Placement, type Site } from "@/lib/types";

export async function POST(req: Request) {
  if (!sameOrigin(req)) return Response.json({ error: "That did not come from the review page." }, { status: 403 });
  const a = await access();
  if ("error" in a) return Response.json({ error: a.error, signedOut: a.status === 401 }, { status: a.status });

  const b = await req.json().catch(() => null);
  const who = cleanWho(b?.who);
  if (!who) return Response.json({ error: "Type your first name at the top first." }, { status: 400 });
  if (!(ACTIONS as readonly string[]).includes(b?.action) && b?.action !== "place") return Response.json({ error: "bad action" }, { status: 400 });
  try {
    // The batch is kept for a minute between taps; a photo it does not have makes one fresh read before giving up.
    const wanted: string[] = [b.sha, ...(Array.isArray(b.shas) ? b.shas : [])].filter((x) => typeof x === "string");
    let batch = await a.store.loadBatch();
    if (wanted.some((s) => !batch.photos.some((p) => p.sha256 === s))) batch = await a.store.loadBatch(true);
    const ids = siteIds(await a.store.readTenant());
    if (b.action === "place") {
      if (!ids.includes(b.site) || !SLOTS.includes(b.slot)) return Response.json({ error: "bad place" }, { status: 400 });
      const { choices } = await a.store.readDecisions();
      const at = new Date().toISOString();
      if (b.slot === "gallery") {
        // The carousel: the whole list each time, up to CAROUSEL_LIMIT photos chosen Use for that business.
        const shas: string[] = Array.isArray(b.shas) ? [...new Set(b.shas.filter((x: unknown) => typeof x === "string"))] as string[] : [];
        if (shas.length > CAROUSEL_LIMIT) return Response.json({ error: `The carousel holds up to ${CAROUSEL_LIMIT} photos.` }, { status: 400 });
        const photos = shas.map((sha) => batch.photos.find((p) => p.sha256 === sha));
        if (photos.some((p) => !p) || carouselCandidates(photos as typeof batch.photos, choices, b.site).length !== shas.length)
          return Response.json({ error: "Only photos already chosen Use for this business can go in its carousel." }, { status: 400 });
        const d: Placement = { at, who, shas, action: "place", site: b.site, slot: "gallery", by: a.login };
        await a.store.appendDecision(d, `carousel for ${b.site}: ${shas.length} photos (${who})`);
        return Response.json({ ok: true, decision: d });
      }
      // "This is the banner" or "This is the story photo": only a wide original already chosen Use for that business.
      const word = b.slot === "story" ? "story photo" : "banner";
      const photo = batch.photos.find((p) => p.sha256 === b?.sha);
      if (!photo) return Response.json({ error: "unknown photo" }, { status: 404 });
      if (!bannerCandidates([photo], choices, b.site).length)
        return Response.json({ error: `Only a wide photo already chosen Use for this business can be its ${word}.` }, { status: 400 });
      const d: Placement = { at, who, sha: photo.sha256, action: "place", site: b.site, slot: b.slot, by: a.login };
      await a.store.appendDecision(d, `${word} for ${b.site}: ${photo.file} (${who})`);
      return Response.json({ ok: true, decision: d });
    }
    const photo = batch.photos.find((p) => p.sha256 === b?.sha);
    if (!photo) return Response.json({ error: "unknown photo" }, { status: 404 });
    // A small copy can't go on a website (publish takes camera originals only), so there is nothing to choose.
    if (photo.kind !== "camera" && b.action !== "clear")
      return Response.json({ error: "This is a small copy, not the original, so it can't go on the website." }, { status: 400 });
    const site: Site | null = b.action === "use" ? (ids.includes(b.site) ? b.site : photo.site) : null;
    if (b.action === "use" && !site) return Response.json({ error: "Pick which business first." }, { status: 400 });
    const d: Decision = {
      at: new Date().toISOString(),
      who,
      sha: photo.sha256,
      action: b.action,
      site,
      note: typeof b.note === "string" ? b.note.slice(0, 300) : undefined,
      children_ok: b.action === "use" && photo.people === "minors" ? true : undefined,
      by: a.login,
    };
    await a.store.appendDecision(d, `${b.action} ${photo.file} (${who})`);
    return Response.json({ ok: true, decision: d });
  } catch (e) {
    return Response.json({ error: (e as Error).message }, { status: 502 });
  }
}
