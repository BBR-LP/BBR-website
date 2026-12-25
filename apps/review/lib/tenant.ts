// The customer's settings, from tenant.json in their data repo (maka/ozan/docs/007). The page takes its site list
// from here, so nothing about one customer is written in this code. No file access in here: the browser imports the type.

export type TenantSite = { id: string; name: string; dir: string; on_template?: boolean; stand_ins?: boolean };
export type Tenant = { sites: TenantSite[] };

export const VERSION = 1;

// The checked tenant, or an Error that says what is wrong in words someone can act on.
export function parseTenant(text: string): Tenant {
  let t: unknown;
  try {
    t = JSON.parse(text);
  } catch {
    throw new Error("tenant.json is not valid JSON");
  }
  const o = t as { version?: unknown; sites?: unknown };
  if (!o || typeof o !== "object" || o.version !== VERSION) throw new Error(`tenant.json: version must be ${VERSION}`);
  const rows = Array.isArray(o.sites) ? (o.sites as Record<string, unknown>[]) : [];
  const ids = rows.map((r) => r?.id);
  const plain = ids.every((i) => typeof i === "string" && /^[a-z0-9-]+$/.test(i));
  if (rows.length === 0 || !plain || new Set(ids).size !== ids.length || !rows.every((r) => r.name && r.dir))
    throw new Error("tenant.json: sites need a unique plain id (a-z, 0-9, -), a name and a dir each");
  return { sites: rows.map((r) => ({ id: r.id as string, name: String(r.name), dir: String(r.dir), on_template: r.on_template === true, stand_ins: r.stand_ins === true })) };
}

export const siteIds = (t: Pick<Tenant, "sites">): string[] => t.sites.map((s) => s.id);
