"use client";
import { useState } from "react";
import { Send, LoaderCircle } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
export default function LoginPage() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  async function loginWithGoogle() {
    try {
      setLoading(true);
      setError("");
      const supabase = createClient();
      const { error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: `${window.location.origin}/auth/callback`,
          queryParams: {
            prompt: "select_account",
          },
        },
      });
      if (error) throw error;
    } catch {
      setError("Unable to sign in. Please try again.");
      setLoading(false);
    }
  }
  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-50 px-5 font-sans">
      <div className="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-9 shadow-sm">
        <div className="mb-8 flex items-center justify-center gap-3">
          <div className="rounded-xl bg-blue-600 p-3">
            <Send size={25} className="text-white" />
          </div>
          <h1 className="text-2xl font-bold text-slate-900">
            Post<span className="text-blue-600">Pilot</span>
          </h1>
        </div>
        <h2 className="text-center text-3xl font-bold text-slate-900">
          Welcome back
        </h2>
        <p className="mt-3 text-center text-sm leading-6 text-slate-500">
          Manage your LinkedIn content, review posts
          and track your automation.
        </p>
        <button
          onClick={loginWithGoogle}
          disabled={loading}
          className="mt-8 flex w-full cursor-pointer items-center justify-center gap-3 rounded-xl border border-slate-300 bg-white px-5 py-3.5 font-medium text-slate-800 transition hover:bg-slate-50 disabled:opacity-60"
        >
          {loading ? (
            <LoaderCircle className="animate-spin" size={20} />
          ) : (
            <span className="text-xl font-bold text-blue-600">
              G
            </span>
          )}
          {loading ? "Connecting..." : "Continue with Google"}
        </button>
        {error && (
          <p className="mt-4 text-center text-sm text-red-600">
            {error}
          </p>
        )}
        <p className="mt-8 text-center text-xs text-slate-400">
          Secure authentication powered by Supabase
        </p>
      </div>
    </main>
  );
}