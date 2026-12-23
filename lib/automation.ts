import { createClient } from "@supabase/supabase-js";
import {
  createCipheriv,
  createDecipheriv,
  randomBytes,
  timingSafeEqual,
} from "node:crypto";

export function env(key: string) {
  const value = process.env[key];
  if (!value) throw new Error("Configuration missing");
  return value;
}
export function admin() {
  return createClient(
    env("NEXT_PUBLIC_SUPABASE_URL"),
    env("SUPABASE_SECRET_KEY"),
    { auth: { persistSession: false, autoRefreshToken: false } },
  );
}
export function matches(value: string | null, key: string) {
  const a = Buffer.from(value || ""),
    b = Buffer.from(process.env[key] || "");
  return a.length > 0 && a.length === b.length && timingSafeEqual(a, b);
}
export function seal(token: string, user: string) {
  const iv = randomBytes(12),
    cipher = createCipheriv(
      "aes-256-gcm",
      Buffer.from(env("TOKEN_KEY_BASE64"), "base64"),
      iv,
    );
  cipher.setAAD(Buffer.from(user));
  const encrypted = Buffer.concat([cipher.update(token), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), encrypted]).toString("base64");
}
export function unseal(value: string, user: string) {
  const b = Buffer.from(value, "base64"),
    cipher = createDecipheriv(
      "aes-256-gcm",
      Buffer.from(env("TOKEN_KEY_BASE64"), "base64"),
      b.subarray(0, 12),
    );
  cipher.setAAD(Buffer.from(user));
  cipher.setAuthTag(b.subarray(12, 28));
  return Buffer.concat([
    cipher.update(b.subarray(28)),
    cipher.final(),
  ]).toString();
}
export function format(text: unknown) {
  if (typeof text !== "string") return "";
  const clean = text
    .replace(/\\r\\n|\\n|\r\n/g, "\n")
    .replace(/^#{1,6}\s+/gm, "")
    .replace(/\*\*([^\n]+?)\*\*/g, "$1")
    .trim();
  return clean.length <= 2800 ? clean : "";
}
export type Task = { u: string; c: string; p?: string; v?: string };
export async function step(t: Task, op: string, body?: string) {
  const { data, error } = await admin().rpc("pp_step", { ...t, op, body });
  if (error || !data) throw new Error("State unavailable");
  return data;
}
export async function telegram(method: string, payload: object) {
  if (process.env.ENABLE_DELIVERY !== "true") throw new Error();
  if (process.env.TELEGRAM_VIA_N8N === "true") {
    if (method !== "sendMessage") return;
    const response = await fetch(
      new URL("/webhook/postpilot-telegram", env("N8N_WEBHOOK_URL")),
      {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-postpilot-secret": env("N8N_WEBHOOK_SECRET"),
        },
        body: JSON.stringify(payload),
        redirect: "error",
        signal: AbortSignal.timeout(12000),
      },
    );
    if (!response.ok || !(await response.json()).ok)
      throw new Error("Telegram delivery failed");
    return;
  }
  const r = await fetch(
    "https://api.telegram.org/bot" + env("TELEGRAM_BOT_TOKEN") + "/" + method,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      redirect: "error",
      signal: AbortSignal.timeout(6000),
    },
  );
  if (!r.ok || !(await r.json()).ok) throw new Error();
}
type SessionDb = import("@supabase/supabase-js").SupabaseClient;
// Compatibility with the original authenticated, generation_id-guarded RPCs.
async function originalClaim(db: SessionDb, t: Task) {
  const { data: campaign } = await db
    .from("campaigns")
    .select("id,name,total_posts,status")
    .eq("id", t.c)
    .eq("user_id", t.u)
    .eq("status", "active")
    .single();
  if (!campaign) throw new Error();
  const { data: settings } = await db
    .from("automation_settings")
    .select("*")
    .eq("user_id", t.u)
    .single();
  if (!settings || "pp_zone" in settings) throw new Error();
  const current = await db
    .from("posts")
    .select("*")
    .eq("user_id", t.u)
    .eq("campaign_id", t.c)
    .in("status", ["generating", "pending_approval", "approved", "publishing"])
    .limit(1);
  if (current.error) throw current.error;
  const row = current.data[0];
  if (row) {
    if (
      row.status !== "generating" ||
      !row.generation_id ||
      !(Date.parse(row.updated_at) < Date.now() - 180000)
    )
      return "Review the current post or wait three minutes for generation.";
    await originalFinish(db, row, null);
  }
  const { data, error } = await db.rpc("claim_post", { target_campaign: t.c });
  const post = Array.isArray(data) ? data[0] : data;
  if (error || !post?.id || !post.generation_id)
    return "Unable to claim this topic. Check the current post and campaign.";
  return { post, campaign, settings };
}
async function originalFinish(
  db: SessionDb,
  post: { id: string; generation_id: string },
  content: string | null,
) {
  const { data, error } = await db.rpc("finish_generation", {
    target_post: post.id,
    target_generation: post.generation_id,
    generated_content: content,
  });
  if (error || data === false) throw new Error();
  const saved = await db
    .from("posts")
    .select("status,content")
    .eq("id", post.id)
    .single();
  if (
    !saved.data ||
    (content === null
      ? saved.data.status === "generating"
      : saved.data.status !== "pending_approval" ||
        saved.data.content !== content)
  )
    throw new Error();
}
export async function draft(
  t: Task,
  op: string,
  edited?: string,
  original?: SessionDb,
) {
  let result;
  if (op === "edit") result = await step(t, op, edited);
  else {
    const url = new URL(env("N8N_WEBHOOK_URL")),
      secret = env("N8N_WEBHOOK_SECRET");
    if (url.protocol !== "https:" || !/^\/webhook(-test)?\//.test(url.pathname))
      return "Check n8n webhook configuration.";
    const {data:account}=await admin().from("pp_accounts").select("chat,member").eq("user_id",t.u).single()
    if(!account?.chat||!account.member||account.member!==process.env.N8N_LINKEDIN_MEMBER)return "Connect Telegram and LinkedIn first."
    const record = original
      ? await originalClaim(original, t)
      : await step(t, op);
    if (typeof record === "string") return record;
    const { post, campaign, settings } = record;
    const claim = { ...t, p: post.id, v: post.pp_version };
    let reason = "n8n unavailable or timed out. Retry this topic.";
    try {
      const r = await fetch(url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-postpilot-secret": secret,
          "Idempotency-Key": post.generation_id,
        },
        redirect: "error",
        signal: AbortSignal.timeout(45000),
        body: JSON.stringify({
          mode: "generate_draft",
          dryRun: false,
          trigger: op,
          userId: t.u,chatId:account.chat,member:account.member,
          campaignId: t.c,
          campaignName: campaign.name,
          campaignStatus: campaign.status,
          postId: post.id,
          generationId: post.generation_id,
          day: post.day_number,
          topic: post.topic,
          totalDays: campaign.total_posts,
          language: settings.language,
          tone: settings.writing_tone,
          timestamp: new Date().toISOString(),
        }),
      });
      reason =
        "n8n returned HTTP " +
        r.status +
        ". Check workflow activation and credentials.";
      if (r.status === 404)
        reason = url.pathname.includes("/webhook-test/")
          ? "n8n test listener is offline. Start Listen for test event, then retry."
          : "Activate the n8n workflow and check the production webhook URL.";
      if (!r.ok) throw new Error();
      reason = "Invalid draft. Check the n8n formatter.";
      const data = await r.json(),
        content = format(data.text);
      if (
        !content ||
        (data.generationId !== undefined &&
          data.generationId !== post.generation_id)
      )
        throw new Error();
      reason = "Draft save could not be confirmed. Refresh before retrying.";
      if (original) {
        await originalFinish(original, post, content);
        return "";
      }
      await step(claim, "finish", content);return "";
    } catch {
      try {
        if (original) await originalFinish(original, post, null);
        else await step(claim, "fail", reason);
      } catch {
        return reason + " Save status uncertain. Refresh in three minutes.";
      }
      return reason;
    }
  }
  const { post, campaign } = result;
  const { data } = await admin()
    .from("pp_accounts")
    .select("chat")
    .eq("user_id", t.u)
    .maybeSingle();
  if (data?.chat && campaign.status === "active") {
    try {
      await telegram("sendMessage", {
        chat_id: data.chat,
        text:
          campaign.name +
          " · Day " +
          post.day_number +
          "\n" +
          post.topic +
          "\n\n" +
          post.content,
        reply_markup: {
          inline_keyboard: [
            ["approve", "reject"].map((a) => ({
              text: a === "approve" ? "Approve & publish" : "Reject",
              callback_data: a + ":" + post.pp_version,
            })),
          ],
        },
      });
    } catch {
      await step({ ...t, p: post.id, v: post.pp_version }, "delivery_error");
    }
  }
  return "";
}
export async function share(member: string, token: string, content: string) {
  const r = await fetch("https://api.linkedin.com/v2/ugcPosts", {
    method: "POST",
    redirect: "error",
    signal: AbortSignal.timeout(15000),
    headers: {
      Authorization: "Bearer " + token,
      "X-Restli-Protocol-Version": "2.0.0",
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      author: "urn:li:person:" + member,
      lifecycleState: "PUBLISHED",
      specificContent: {
        "com.linkedin.ugc.ShareContent": {
          shareCommentary: { text: content },
          shareMediaCategory: "NONE",
        },
      },
      visibility: { "com.linkedin.ugc.MemberNetworkVisibility": "PUBLIC" },
    }),
  });
  const id = r.headers.get("x-restli-id");
  if (r.status !== 201 || !id || !/^urn:li:(share|ugcPost):\d+$/.test(id))
    throw new Error();
  return id;
}
export async function decide(
  t: Task,
  op: "approve" | "reject" | "dispatch",
  chat?: string,
) {
  const { data: a } = await admin()
    .from("pp_accounts")
    .select("*")
    .eq("user_id", t.u)
    .maybeSingle();
  if (chat && a?.chat !== chat) return "Account mismatch";
  if (op === "reject") {
    await step(t, op);
    return "";
  }
  if (process.env.ENABLE_LINKEDIN_PUBLISH !== "true")
    return "Publishing disabled.";
  if (
    !a?.member ||
    !a.credential ||
    !(Date.parse(a.expires) > Date.now() + 60000)
  )
    return "Connect LinkedIn first.";
  const token = unseal(a.credential, t.u);
  const { post, settings } =
    op === "dispatch"
      ? (
          await admin()
            .rpc("pp_dispatch", { ...t })
            .throwOnError()
        ).data
      : await step(t, op);
  try {
    const id = await share(a.member, token, post.pp_approved);
    await step(t, "published", id);
    if (a.chat && settings.notifications_enabled)
      await telegram("sendMessage", {
        chat_id: a.chat,
        text: "Published https://www.linkedin.com/feed/update/" + id + "/",
      }).catch(() => {});
    return "";
  } catch {
    await step(t, "unknown").catch(() => {});
    return "Publication uncertain. Check LinkedIn before reconciliation.";
  }
}
