import { createHmac, randomUUID } from "node:crypto";

export interface QuotaActor {
  actorKey: string;
  limit: number;
}

interface Reservation {
  allowed: boolean;
  remaining: number;
  refund: () => Promise<void>;
}

const local = new Map<string, number>();
let activeDay = "";

// Local development and previews can run without production database access.
function reserveLocal({ actorKey, limit }: QuotaActor, day: string): Reservation {
  if (day !== activeDay) {
    local.clear();
    activeDay = day;
  }
  const used = local.get(actorKey) ?? 0;
  const allowed = used < limit;
  if (allowed) local.set(actorKey, used + 1);
  let pending = allowed;
  return {
    allowed,
    remaining: Math.max(0, limit - used - Number(allowed)),
    refund: async () => {
      if (pending && activeDay === day) local.set(actorKey, Math.max(0, (local.get(actorKey) ?? 0) - 1));
      pending = false;
    },
  };
}

// A shared database reservation covers all Vercel workers and all four modes.
// Never persist raw IPs, user IDs or submissions in the quota table.
export async function reserveQuota(actor: QuotaActor): Promise<Reservation> {
  const day = new Date().toISOString().slice(0, 10);
  const secret = process.env.AI_QUOTA_SECRET?.trim();
  if (!secret && process.env.VERCEL_ENV !== "production") return reserveLocal(actor, day);
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!secret || !url || !key) throw new Error("AI quota is not configured");
  const prefix = actor.actorKey.startsWith("u:") ? "u" : "ip";
  const digest = createHmac("sha256", secret).update(`${day}:${actor.actorKey}`).digest("hex");
  const ticket = randomUUID();
  const update = async (refund: boolean) => {
    const res = await fetch(`${url}/rest/v1/rpc/nopochin_ai_quota`, {
      method: "POST",
      headers: { apikey: key, "x-nopochin-quota": secret, "Content-Type": "application/json" },
      body: JSON.stringify({ p_actor: `${prefix}:${digest}`, p_day: day, p_ticket: ticket, p_refund: refund }),
      cache: "no-store",
      signal: AbortSignal.timeout(4000),
    });
    if (!res.ok) throw new Error("AI quota service unavailable");
    const count: unknown = await res.json();
    if (typeof count !== "number" || !Number.isInteger(count) || count < -1 || count > actor.limit) {
      throw new Error("Invalid AI quota response");
    }
    return count;
  };
  // Retry the identical ticket if a response was lost after the write.
  const remaining = await update(false).catch(() => update(false));
  return {
    allowed: remaining >= 0,
    remaining: Math.max(0, remaining),
    refund: async () => {
      if (remaining < 0) return;
      await update(true).catch(() => update(true)).catch(() => {
        console.warn("Could not refund AI quota reservation");
      });
    },
  };
}
