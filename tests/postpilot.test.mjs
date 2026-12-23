import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import {
  format,
  share,
  seal,
  unseal,
  matches,
  draft,
} from "../lib/automation.ts";
test("plain LinkedIn text, technical symbols and size", () => {
  assert.equal(format("## **C++**\\n#AI"), "C++\n#AI");
  assert.equal(format("a".repeat(2801)), "");
  assert.equal(format(null), "");
});
test("token isolation and callback authentication", () => {
  process.env.TOKEN_KEY_BASE64 = Buffer.alloc(32, 1).toString("base64");
  const token = seal("sample", "a");
  assert.equal(unseal(token, "a"), "sample");
  assert.throws(() => unseal(token, "b"));
  assert.equal(matches(null, "UNSET"), false);
});
test("mock LinkedIn exact content and uncertain result", async (t) => {
  let n = 0;
  t.mock.method(globalThis, "fetch", async (url, o) => {
    n++;
    assert.equal(
      JSON.parse(o.body).specificContent["com.linkedin.ugc.ShareContent"]
        .shareCommentary.text,
      "Hi\nC#",
    );
    return new Response(null, {
      status: 201,
      headers: n === 1 ? { "x-restli-id": "urn:li:share:123" } : {},
    });
  });
  assert.equal(await share("test", "fake", "Hi\nC#"), "urn:li:share:123");
  await assert.rejects(share("test", "fake", "Hi\nC#"));
  assert.equal(n, 2);
});
test("n8n response contract and failure cleanup via mocked PostgREST", async (t) => {
  Object.assign(process.env, {
    N8N_WEBHOOK_URL: "https://example.invalid/webhook/draft",
    N8N_WEBHOOK_SECRET: "sample",
    NEXT_PUBLIC_SUPABASE_URL: "https://example.invalid",
    SUPABASE_SECRET_KEY: "sample",
  });
  let valid = true;
  const ops = [];
  t.mock.method(globalThis, "fetch", async (url, o) => {
    if (String(url).includes("pp_accounts")) return Response.json([]);
    if (String(url).includes("/webhook/"))
      return Response.json({
        text: "draft",
        generationId: valid ? "id" : "old",
      });
    const { op } = JSON.parse(o.body);
    ops.push(op);
    return Response.json({
      post: { generation_id: "id", id: "p", pp_version: "v" },
      campaign: {},
      settings: {},
    });
  });
  assert.equal(await draft({ u: "user", c: "campaign" }, "generate"), "");
  valid = false;
  assert.match(
    await draft({ u: "user", c: "campaign" }, "generate"),
    /Invalid draft/,
  );
  assert.deepEqual(ops, ["generate", "finish", "generate", "fail"]);
});
test("Postgres migrations and execution lifecycle", async (t) => {
  const db = new PGlite();
  t.after(() => db.close());
  const u = crypto.randomUUID(),
    other = crypto.randomUUID();
  await db.exec(
    "create role anon;create role authenticated;create role service_role bypassrls;create schema auth;create table auth.users(id uuid primary key,email text,raw_user_meta_data jsonb);create function auth.uid() returns uuid language sql as $$select current_setting('test.uid')::uuid$$;grant usage on schema auth to authenticated;",
  );
  for (const f of fs.readdirSync("supabase/migrations").sort())
    await db.exec(fs.readFileSync("supabase/migrations/" + f, "utf8"));
  await db.exec(fs.readFileSync("supabase/telegram-mvp.sql", "utf8"));
  const sql = async (q, args = []) => (await db.query(q, args)).rows;
  await db.exec(
    "insert into auth.users values ('" +
      u +
      "','a',null),('" +
      other +
      "','b',null);set test.uid='" +
      u +
      "';set role authenticated;",
  );
  assert.equal((await sql("select * from profiles")).length, 1);
  await sql("select pp_create('Test',array['AI'])");
  await assert.rejects(sql("select pp_create('Duplicate',array['AI'])"));
  const [{ id: c }] = await sql("select id from campaigns");
  const step = async (op, row = {}, body = null, user = u) =>
    (
      await sql("select pp_step($1,$2,$3,$4,$5,$6) as r", [
        user,
        c,
        op,
        row.id,
        row.pp_version,
        body,
      ])
    )[0].r.post;
  await assert.rejects(step("generate"));
  await assert.rejects(sql("update posts set status='published'"));
  await sql("update automation_settings set posting_time='00:00'");
  await db.exec("reset role");
  await assert.rejects(step("generate"));
  await sql("select pp_toggle($1,'paused')", [c]);
  await assert.rejects(step("generate", {}, null, other));
  const a = await step("schedule");
  await assert.rejects(step("generate"));
  await assert.rejects(step("recover", a));
  await sql("update posts set pp_until=now()-interval '1 minute'");
  const b = await step("recover", a);
  const d = await step("retry", b);
  await assert.rejects(step("finish", a, "old"));
  const e = await step("fail", d, "timeout");
  const f = await step("finish", await step("retry", e), "hello");
  await sql("update posts set pp_until=now()-interval '1 minute'");
  await assert.rejects(step("approve", f));
  const edited = await step("edit", f, "new");
  await assert.rejects(step("approve", f));
  const rejected = await step("reject", edited);
  await assert.rejects(step("approve", edited));
  await sql("update pp_events set created_at=now()-interval '2 minutes'");
  const g = await step("finish", await step("retry", rejected), "final");
  await sql("select pp_toggle($1,'active')", [c]);
  await assert.rejects(step("approve", g));
  await sql("select pp_toggle($1,'paused')", [c]);
  const { counts } = await import("../lib/counts.ts");
  const stats = async () => counts(await sql("select status from posts"));
  await sql("insert into pp_accounts(user_id,chat) values($1,'42')", [u]);
  await sql(
    "insert into pp_bridge values(1,encode(sha256(convert_to('test','UTF8')),'hex'))",
  );
  const approve = async (chat) =>
    (
      await sql("select pp_telegram($1,$2) as r", [
        chat,
        "approve:" + g.pp_version,
      ])
    )[0].r.ok;
  await assert.rejects(approve("42"));
  await sql("select set_config('request.headers',$1,false)", [
    JSON.stringify({ "x-postpilot-secret": "test" }),
  ]);
  assert.equal(await approve("43"), false);
  assert.equal(await approve("42"), true);
  assert.equal(await approve("42"), false);
  assert.equal((await stats()).remaining_posts, 1);
  const dispatch = async () =>
    (
      await sql("select pp_dispatch($1,$2,$3,$4) as r", [
        u,
        c,
        g.id,
        g.pp_version,
      ])
    )[0].r.post;
  assert.equal((await dispatch()).pp_approved, "final");
  await assert.rejects(dispatch());
  assert.equal((await stats()).published_posts, 0);
  await assert.rejects(step("approve", g));
  await step("unknown", g);
  await assert.rejects(step("retry", g));
  const saved = await step("published", g, "urn:li:share:123");
  assert.ok(saved.approved_at && saved.published_at);
  assert.equal(saved.linkedin_post_id, "urn:li:share:123");assert.equal((await stats()).published_posts,1);assert.equal((await stats()).remaining_posts,0);
  assert.equal(
    (await sql("select status from campaigns"))[0].status,
    "completed",
  );
});
test("original RPCs recover only stale generation, release on 404 and save the next draft", async (t) => {
  const { createClient } = await import("@supabase/supabase-js");
  process.env.N8N_WEBHOOK_URL = "https://example.invalid/webhook-test/draft";
  process.env.N8N_WEBHOOK_SECRET = "sample";
  let status = "generating",
    updated_at = new Date().toISOString(),
    content = null,
    attempts = 0;
  const finished = [];
  t.mock.method(globalThis, "fetch", async (url, o) => {
    const path = new URL(url).pathname;
    if (path.endsWith("/campaigns"))
      return Response.json({ name: "AI", status: "active" });
    if (path.endsWith("/automation_settings"))
      return Response.json({ language: "English" });
    if (path.endsWith("/posts"))
      return Response.json(
        String(url).includes("status=in")
          ? status === "generating"
            ? [{ id: "p", generation_id: "old", status, updated_at }]
            : []
          : { status, content },
      );
    if (path.endsWith("/claim_post"))
      return Response.json([{ id: "p", generation_id: "new" }]);
    if (path.endsWith("/finish_generation")) {
      const data = JSON.parse(o.body);
      finished.push(data.target_generation);
      content = data.generated_content;
      status = content ? "pending_approval" : "failed";
      return Response.json(true);
    }
    attempts++;
    return attempts === 1
      ? new Response(null, { status: 404 })
      : Response.json({ text: "Ready" });
  });
  const client = createClient("https://example.invalid", "sample");
  const run = () => draft({ u: "u", c: "c" }, "generate", undefined, client);
  assert.match(await run(), /wait/);
  assert.equal(attempts, 0);
  updated_at = new Date(0).toISOString();
  assert.match(await run(), /listener is offline/);
  assert.deepEqual(finished, ["old", "new"]);
  assert.equal(await run(), "");
  assert.equal(content, "Ready");
});
test("mock MVP sends Telegram first, binds review to chat, posts approved text once", async (t) => {
  const { decide } = await import("../lib/automation.ts");
  Object.assign(process.env, {
    N8N_WEBHOOK_URL: "https://example.invalid/webhook/draft",
    N8N_WEBHOOK_SECRET: "sample",
    NEXT_PUBLIC_SUPABASE_URL: "https://example.invalid",
    SUPABASE_SECRET_KEY: "sample",
    ENABLE_DELIVERY: "true",
    ENABLE_LINKEDIN_PUBLISH: "true",
    TELEGRAM_BOT_TOKEN: "sample",
    TOKEN_KEY_BASE64: Buffer.alloc(32, 2).toString("base64"),
  });
  const account = {
    chat: "12",
    member: "me",
    credential: seal("fake", "u"),
    expires: new Date(Date.now() + 3600000).toISOString(),
  };
  const events = [];
  const post = {
    id: "p",
    generation_id: "id",
    pp_version: "v",
    topic: "AI",
    day_number: 1,
  };
  t.mock.method(globalThis, "fetch", async (url, o) => {
    const path = new URL(url).pathname;
    if (path.endsWith("/pp_accounts")) return Response.json([account]);
    const data = JSON.parse(o.body);
    if (path.endsWith("/draft"))
      return Response.json({ text: "Draft", generationId: "id" });
    if (path.endsWith("/sendMessage")) {
      assert.equal(data.chat_id, "12");
      if (data.reply_markup)
        assert.equal(
          data.reply_markup.inline_keyboard[0][0].callback_data,
          "approve:v",
        );
      events.push("telegram");
      return Response.json({ ok: true });
    }
    if (path.endsWith("/ugcPosts")) {
      assert.equal(
        data.specificContent["com.linkedin.ugc.ShareContent"].shareCommentary
          .text,
        "Draft",
      );
      events.push("linkedin");
      return new Response(null, {
        status: 201,
        headers: { "x-restli-id": "urn:li:share:100" },
      });
    }
    if (data.op === "approve" && events.includes("approve"))
      return Response.json({ message: "duplicate" }, { status: 409 });
    events.push(data.op);
    if (data.op === "finish") post.content = data.body;
    if (data.op === "approve") post.pp_approved = post.content;
    return Response.json({
      post,
      campaign: { name: "Test", status: "active" },
      settings: { notifications_enabled: true },
    });
  });
  const task = { u: "u", c: "c", p: "p", v: "v" };
  assert.equal(await draft({ u: "u", c: "c" }, "generate"), "");
  assert.match(await decide(task, "approve", "34"), /mismatch/);
  assert.deepEqual(events, ["generate", "finish", "telegram"]);
  assert.equal(await decide(task, "approve", "12"), "");
  await assert.rejects(decide(task, "approve", "12"));
  assert.deepEqual(events, [
    "generate",
    "finish",
    "telegram",
    "approve",
    "linkedin",
    "published",
    "telegram",
  ]);
});
