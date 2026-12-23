import { Suspense } from "react";
import { redirect } from "next/navigation";
import { cookies } from "next/headers";
import { createServerClient } from "@supabase/ssr";
import DemoDashboard from "./DemoDashboard";
import LogoutButton from "./LogoutButton";
async function ProtectedDashboard() {
  const cookieStore = await cookies();
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll() {
          // Session refresh is handled by proxy.ts
        },
      },
    }
  );
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();
  if (error || !user) {
    redirect("/login");
  }
  return (
    <>
      <div className="flex items-center justify-end gap-5 bg-slate-900 px-6 py-3 font-sans">
        <span className="truncate text-sm text-white">
          {user.email}
        </span>
        <LogoutButton />
      </div>
      <DemoDashboard />
    </>
  );
}
export default function Home() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-slate-50 text-slate-600">
          Checking authentication...
        </div>
      }
    >
      <ProtectedDashboard />
    </Suspense>
  );
}