import { createClient } from "@/lib/supabase/server";
import { admin, decide, draft, env, step } from "@/lib/automation";
export async function POST(r: Request) {
  const fail = (message: string, status = 409) =>
    Response.json({ message }, { status });
  if (r.headers.get("origin") !== new URL(process.env.APP_URL || r.url).origin)
    return fail("Invalid origin", 403);
  const db = await createClient();
  const {
    data: { user },
  } = await db.auth.getUser();
  if (!user) return fail("Login required", 401);

  try {
    const { op, c, p, v, content } = await r.json();
    const u = user.id;
    if (!process.env.SUPABASE_SECRET_KEY && op !== "generate")
      return fail("Account linking and approvals need server setup.", 503);
    if (op === "pair") {
      const name = env("TELEGRAM_BOT_NAME");
      if (!/^\w+$/.test(name) || process.env.ENABLE_DELIVERY !== "true")
        return fail("Telegram disabled");
      const pair = crypto.randomUUID();
      const { error } = await admin()
        .from("pp_accounts")
        .upsert({
          user_id: u,
          pair,
          pair_until: new Date(Date.now() + 600000).toISOString(),
        });
      if (error) throw error;
      return Response.json({ url: "https://t.me/" + name + "?start=" + pair });
    }
    const valid = (id: unknown) =>
      typeof id === "string" && /^[a-f0-9-]{36}$/i.test(id);
    if (
      !valid(c) ||
      !["generate", "edit", "approve", "reject", "retry", "recover"].includes(
        op,
      ) ||
      (op !== "generate" && (!valid(p) || !valid(v)))
    )
      return fail("Invalid action", 400);
    const task = op === "generate" ? { u, c } : { u, c, p, v };
    if (
      op === "edit" &&
      (typeof content !== "string" || !content.trim() || content.length > 2800)
    )
      return fail("Enter up to 2800 characters", 400);
    if (op === "recover") {
      await step(task, op);
      return Response.json({ success: true });
    }
    const message =
      op === "approve" || op === "reject"
        ? await decide(task, op)
        : await draft(
            task,
            op,
            content,
            process.env.SUPABASE_SECRET_KEY ? undefined : db,
          );
    return message ? fail(message) : Response.json({ success: true });
  } catch {
    return fail(
      "Check connections and campaign status. Refresh to review the current draft or renew an expired approval.",
    );
  }
}
