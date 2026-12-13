import { NextRequest, NextResponse } from "next/server";
import { collectPages } from "@/lib/collect-pages";
import { getSupabase } from "@/lib/supabase";

export const dynamic = "force-dynamic";

const HARD_CAP = 5000;

export async function GET(request: NextRequest) {
  const supabase = getSupabase();
  const { searchParams } = new URL(request.url);
  const category = searchParams.get("category");
  const since = searchParams.get("since");
  const until = searchParams.get("until");
  const body = searchParams.get("body");
  const limitParam = searchParams.get("limit");
  const explicitLimit = limitParam != null && limitParam.trim() !== "";
  const parsed = parseInt(limitParam || "", 10);
  const limit = explicitLimit
    ? Math.min(Number.isNaN(parsed) || parsed < 1 ? 50 : parsed, HARD_CAP)
    : null;
  const offset = Math.max(parseInt(searchParams.get("offset") || "0", 10) || 0, 0);
  // upcoming=true → soonest first; archive (until) → most recent first
  const ascending = searchParams.get("upcoming") === "true";

  const { data, error } = await collectPages((from, to) => {
    let query = supabase
      .from("agenda_items")
      .select("*")
      .order("date", { ascending });

    if (category) {
      const categories = category.split(",").map((c) => c.trim());
      query = query.in("category", categories);
    }

    if (since) {
      query = query.gte("date", since);
    }

    if (until) {
      query = query.lt("date", until);
    }

    if (body) {
      query = query.ilike("body", `%${body}%`);
    }

    return query.range(from, to);
  }, { offset, limit, hardCap: HARD_CAP });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json(data);
}
