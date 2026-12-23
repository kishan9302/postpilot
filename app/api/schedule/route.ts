import { admin, matches, draft, step } from "@/lib/automation";
export async function POST(r: Request) {
  if (!matches(r.headers.get("x-postpilot-cron"), "CRON_SECRET"))
    return new Response(null, { status: 403 });
  const db = admin();
  const stale = await db
    .from("posts")
    .select("id,user_id,campaign_id,pp_version")
    .in("status", ["generating", "publishing"])
    .lte("pp_until", new Date().toISOString())
    .limit(25);
  if (stale.error) return new Response(null, { status: 503 });
  await Promise.allSettled(
    stale.data.map((p) =>
      step(
        { u: p.user_id, c: p.campaign_id, p: p.id, v: p.pp_version },
        "recover",
      ),
    ),
  );
  const due = await db.from("pp_due").select("*").limit(5);
  if (due.error) return new Response(null, { status: 503 });
  const results = await Promise.allSettled(
    due.data.map((c) => draft({ u: c.user_id, c: c.id }, "schedule")),
  );
  return Response.json({
    attempted: results.length,
    generated: results.filter((x) => x.status === "fulfilled" && !x.value)
      .length,
  });
}
