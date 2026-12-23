import { admin, matches, decide, telegram } from "@/lib/automation";
export async function POST(r: Request) {
  if (
    !matches(
      r.headers.get("x-telegram-bot-api-secret-token"),
      "TELEGRAM_WEBHOOK_SECRET",
    ) ||
    process.env.ENABLE_DELIVERY !== "true"
  )
    return new Response(null, { status: 403 });
  const update = await r.json().catch(() => null),
    q = update?.callback_query,
    m = q?.message ?? update?.message;
  const chat = m?.chat?.id;
  const done = () => Response.json({ ok: true });
  if (!chat || m.chat.type !== "private" || chat !== (q ?? m).from?.id)
    return done();
  const db = admin();
  if (!q) {
    const pair = /^\/start ([a-f0-9-]{36})$/.exec(m.text)?.[1];
    if (pair)
      await db
        .from("pp_accounts")
        .update({ chat: String(chat), pair: null, pair_until: null })
        .eq("pair", pair)
        .gt("pair_until", new Date().toISOString());
    return done();
  }
  const match = /^(approve|reject):([a-f0-9-]{36})$/.exec(q.data);
  let text = "Expired or already handled. Check dashboard.";
  if (match) {
    const { data: a } = await db
      .from("pp_accounts")
      .select("user_id")
      .eq("chat", String(chat))
      .maybeSingle();
    if (a) {
      const { data: p } = await db
        .from("posts")
        .select("campaign_id,id")
        .eq("user_id", a.user_id)
        .eq("pp_version", match[2])
        .maybeSingle();
      if (p)
        try {
          text =
            (await decide(
              { u: a.user_id, c: p.campaign_id, p: p.id, v: match[2] },
              match[1] === "approve" ? "approve" : "reject",
              String(chat),
            )) || "Done";
        } catch {}
    }
  }
  await telegram("answerCallbackQuery", {
    callback_query_id: q.id,
    text,
  }).catch(() => {});
  return done();
}
