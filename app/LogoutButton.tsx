"use client";
import { LogOut } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
export default function LogoutButton() {
  async function logout() {
    const supabase = createClient();
    const { error } = await supabase.auth.signOut({
      scope: "local",
    });
    if (error) {
      alert("Logout failed. Please try again.");
      return;
    }
    window.location.replace("/login");
  }
  return (
    <button
      onClick={logout}
      className="flex cursor-pointer items-center gap-2 rounded-lg border border-slate-600 px-4 py-2 text-sm text-white hover:bg-slate-700"
    >
      <LogOut size={16} />
      Logout
    </button>
  );
}