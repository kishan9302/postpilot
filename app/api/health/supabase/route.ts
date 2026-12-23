import { NextResponse } from "next/server";

export async function GET() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) {
    return NextResponse.json(
      {
        success: false,
        message: "Missing environment variables",
      },
      { status: 500 }
    );
  }
  if (!key.startsWith("sb_publishable_")) {
    return NextResponse.json(
      {
        success: false,
        message: "Expected a Supabase publishable key",
      },
      { status: 500 }
    );
  }
  try {
    const response = await fetch(
      `${url.replace(/\/$/, "")}/auth/v1/settings`,
      {
        headers: {
          apikey: key,
        },
        cache: "no-store",
        signal: AbortSignal.timeout(10000),
      }
    );
    if (!response.ok) {
      return NextResponse.json(
        {
          success: false,
          message: "Supabase connection failed",
          statusCode: response.status,
        },
        { status: 502 }
      );
    }
    return NextResponse.json({
      success: true,
      message: "Supabase connected successfully",
      project: "PostPilot",
      authService: "Reachable",
      environment: "Configured",
      timestamp: new Date().toISOString(),
    });
  } catch {
    return NextResponse.json(
      {
        success: false,
        message: "Unable to reach Supabase",
      },
      { status: 503 }
    );
  }
}
