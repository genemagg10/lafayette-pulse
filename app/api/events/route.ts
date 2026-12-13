import { NextRequest } from "next/server";
import { isDayKey, ptBoundIso } from "@/lib/calendar-time";
import { collectPages } from "@/lib/collect-pages";
import { jsonNoStore, parseLimit, parseOffset, safeList } from "@/lib/safe-list";

export const dynamic = "force-dynamic";
export const revalidate = 0;

/** Safety ceiling. The live table is well under this. */
const HARD_CAP = 5000;

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const eventType = searchParams.get("event_type")?.trim();
    const organizationId = searchParams.get("organization_id")?.trim();
    const since = searchParams.get("since")?.trim();
    const until = searchParams.get("until")?.trim();
    const search = searchParams.get("search")?.trim();
    const upcoming = searchParams.get("upcoming") === "true";
    const limitParam = searchParams.get("limit");
    const explicitLimit = limitParam != null && limitParam.trim() !== "";
    const limit = explicitLimit ? parseLimit(request, 50, HARD_CAP) : null;
    const offset = parseOffset(request);

    return await safeList((supabase) => {
      // Status is not filtered in SQL. `select("*")` works before the column
      // exists, and calendars still need cancelled rows. Map pins and
      // upcoming counts drop them with omitCancelledEvents.
      // No `limit` query means every matching row. PostgREST pages at 1,000,
      // so a single `.limit(100)` used to hide events past that cap.
      const load = (from: number, to: number) => {
        let query = supabase
          .from("events")
          .select("*")
          .order("starts_at", { ascending: upcoming });

        if (eventType) {
          query = query.eq("event_type", eventType);
        }
        if (organizationId) {
          query = query.eq("organization_id", organizationId);
        }
        if (since) {
          query = query.gte("starts_at", isDayKey(since) ? ptBoundIso(since) : since);
        }
        if (until) {
          query = query.lt("starts_at", isDayKey(until) ? ptBoundIso(until) : until);
        }
        if (search) {
          query = query.or(
            `title.ilike.%${search}%,description.ilike.%${search}%,body.ilike.%${search}%`
          );
        }

        return query.range(from, to);
      };

      return collectPages(load, { offset, limit, hardCap: HARD_CAP });
    });
  } catch {
    return jsonNoStore([]);
  }
}
