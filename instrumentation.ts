export async function register() {
  if (
    process.env.NEXT_RUNTIME !== "nodejs" ||
    process.env.ENABLE_LINKEDIN_PUBLISH !== "true" ||
    process.env.TELEGRAM_VIA_N8N !== "true"
  )
    return;
  const { admin, decide } = await import("./lib/automation");
  async function consume() {
    try {
      const { data } = await admin()
        .from("pp_decisions")
        .select("*")
        .is("handled_at", null)
        .gt("created_at", new Date(Date.now() - 86400000).toISOString())
        .limit(10);
      for (const d of data || [])
        await decide(
          { u: d.user_id, c: d.campaign_id, p: d.post_id, v: d.version },
          "dispatch",
          d.chat,
        ).catch(() => {});
    } finally {
      setTimeout(() => void consume().catch(() => {}), 10000).unref();
    }
  }
  void consume().catch(() => {});
}
