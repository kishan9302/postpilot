import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { admin, seal, env } from "@/lib/automation";
export async function GET(r: Request) {
  const {
    data: { user },
  } = await (await createClient()).auth.getUser();
  if (!user) return new Response(null, { status: 401 });
  const back = (state: string) =>
    NextResponse.redirect(new URL("/?connection=" + state, r.url));
  try {
    const url = new URL(r.url),
      redirect_uri = new URL("/api/linkedin", env("APP_URL")).href,
      client_id = env("LINKEDIN_CLIENT_ID");
    if (url.origin !== new URL(redirect_uri).origin) return back("failed");
    const db = admin();
    if (url.searchParams.has("start")) {
      const state = crypto.randomUUID();
      const { error } = await db
        .from("pp_accounts")
        .upsert({
          user_id: user.id,
          oauth: state,
          oauth_until: new Date(Date.now() + 600000).toISOString(),
        });
      if (error) throw error;
      return NextResponse.redirect(
        "https://www.linkedin.com/oauth/v2/authorization?" +
          new URLSearchParams({
            response_type: "code",
            state,
            client_id,
            redirect_uri,
            scope: "openid profile w_member_social",
          }),
      );
    }
    const code = url.searchParams.get("code"),
      state = url.searchParams.get("state");
    if (!code || !state) return back("failed");
    const { data } = await db
      .from("pp_accounts")
      .update({ oauth: null, oauth_until: null })
      .eq("user_id", user.id)
      .eq("oauth", state)
      .gt("oauth_until", new Date().toISOString())
      .select("user_id")
      .single();
    if (!data) return back("failed");
    const token = await fetch("https://www.linkedin.com/oauth/v2/accessToken", {
      method: "POST",
      body: new URLSearchParams({
        grant_type: "authorization_code",
        code,
        redirect_uri,
        client_id,
        client_secret: env("LINKEDIN_CLIENT_SECRET"),
      }),
      redirect: "error",
      signal: AbortSignal.timeout(10000),
    });
    if (!token.ok) throw new Error();
    const { access_token, expires_in } = await token.json();
    if (!access_token || !expires_in) throw new Error();
    const info = await fetch("https://api.linkedin.com/v2/userinfo", {
      headers: { Authorization: "Bearer " + access_token },
      redirect: "error",
      signal: AbortSignal.timeout(10000),
    });
    const { sub } = await info.json();
    if (!info.ok || !sub) throw new Error();
    const { error } = await db
      .from("pp_accounts")
      .update({
        member: sub,
        credential: seal(access_token, user.id),
        expires: new Date(Date.now() + expires_in * 1000).toISOString(),
      })
      .eq("user_id", user.id);
    if (error) throw error;
    return back("connected");
  } catch {
    return back("failed");
  }
}
